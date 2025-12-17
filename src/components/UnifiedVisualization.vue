<template>
  <div id="container" style="position: absolute; inset: 0; overflow: hidden">
    <Visualization2D
      v-if="props.mode === '2D'"
      :dataset="dataset"
      :currentTime="animation.currentTime.value"
      :trips="tripData.trips.value"
      :closedEdges="tripData.closedEdgesFromTrips.value"
      :interpolateSample="tripData.interpolateSample"
      :colorFromFraction="tripData.colorFromFraction"
      :initialCenter="initialCenter"
      :initialCamera="cameraState"
      @update:camera="handleCameraUpdate"
    />

    <Visualization3D
      v-else
      :dataset="dataset"
      :currentTime="animation.currentTime.value"
      :trips="tripData.trips.value"
      :closedEdges="tripData.closedEdgesFromTrips.value"
      :interpolateSample="tripData.interpolateSample"
      :initialCenter="initialCenter"
      :initialCamera="cameraState"
      @update:camera="handleCameraUpdate"
    />
  </div>
</template>

<script setup lang="ts">
import {
  onMounted,
  onBeforeUnmount,
  ref,
  watch,
  computed,
  defineAsyncComponent,
} from "vue";
import { useAppStore } from "@/stores";
import { useTripData } from "@/composables/useTripData";
import { useAnimationController } from "@/composables/useAnimationController";
import type { CameraState } from "@/types";

// Lazy load heavy visualization components
const Visualization2D = defineAsyncComponent(
  () => import("./Visualization2D.vue"),
);
const Visualization3D = defineAsyncComponent(
  () => import("./Visualization3D.vue"),
);

const props = defineProps<{
  dataset: string;
  mode: "2D" | "3D";
}>();

const animationSettings = defineModel<{
  isPlaying: boolean;
  speed: 0.5 | 1 | 2 | 5 | 10 | 30 | 60;
  currentTime: number;
}>("animationSettings", { required: true });

const emit = defineEmits<{
  "update:timeRange": [range: { min: number; max: number }];
}>();

const store = useAppStore();
const tripData = useTripData();

const cameraState = ref<CameraState | undefined>(undefined);
const hasInitializedTime = ref(false);
const desiredTime = ref<number | null>(null);
const loadingTrips = ref(false);
let loadTripsReqId = 0;

function handleCameraUpdate(camera: CameraState) {
  cameraState.value = camera;
}

// Load trips data
function loadTrips() {
  const dataset = String(props.dataset || "");
  const raw = store.rawTripsJsonByScenario?.[dataset];

  loadTripsReqId += 1;
  const reqId = loadTripsReqId;

  if (!raw) {
    tripData.loadTripsFromData(null);
    return;
  }

  loadingTrips.value = true;

  const parseAndApply = () => {
    if (reqId !== loadTripsReqId) return;
    try {
      const parsed = JSON.parse(raw);
      tripData.loadTripsFromData(parsed);
    } catch {
      tripData.loadTripsFromData(null);
    } finally {
      if (reqId === loadTripsReqId) loadingTrips.value = false;
    }
  };

  if (window.requestIdleCallback) {
    // Important: parsing can get starved if the app is constantly animating.
    // Use a timeout so vehicles still appear even under continuous rendering.
    window.requestIdleCallback(() => parseAndApply(), { timeout: 500 });
  } else {
    setTimeout(() => parseAndApply(), 0);
  }
}

// Animation controller (no-op update function since child components react to prop changes)
// Pass refs so animation controller can react to time range changes from loaded data
const animation = useAnimationController(
  tripData.minTime,
  tripData.maxTime,
  () => {}, // Child components watch currentTime and update automatically
);


// Memoized bounding box calculation - only recalculates when network data changes
let cachedBounds: [number, number] | null = null;
let lastNetworkFeatures: any = null;

function calculateBounds(): [number, number] {
  // Return cached value if network data hasn't changed
  if (cachedBounds && lastNetworkFeatures === store.networkFeatures) {
    return cachedBounds;
  }

  if (store.networkFeatures && Array.isArray(store.networkFeatures.features)) {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;

    function visitCoords(coords: any): void {
      if (typeof coords[0] === "number" && typeof coords[1] === "number") {
        const x = coords[0],
          y = coords[1];
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      } else {
        for (const c of coords) visitCoords(c);
      }
    }

    for (const f of store.networkFeatures.features) {
      const g = f && f.geometry;
      if (g && "coordinates" in g) visitCoords((g as any).coordinates);
    }

    if (isFinite(minX) && isFinite(minY) && isFinite(maxX) && isFinite(maxY)) {
      const result: [number, number] = [(minX + maxX) / 2, (minY + maxY) / 2];
      cachedBounds = result;
      lastNetworkFeatures = store.networkFeatures;
      return result;
    }
  }

  if (
    tripData.trips.value.length > 0 &&
    tripData.trips.value[0].path.length > 0
  ) {
    const result: [number, number] = [
      tripData.trips.value[0].path[0][0],
      tripData.trips.value[0].path[0][1],
    ];
    cachedBounds = result;
    return result;
  }

  return [4.3667, 50.8219]; // Brussels default
}

// Calculate initial map center
const initialCenter = computed((): [number, number] => {
  return calculateBounds();
});

// ===== LIFECYCLE =====

onMounted(() => {
  loadTrips();
  animation.start();
});

onBeforeUnmount(animation.stop);

// === DATASET CHANGE ===
watch(
  () => props.dataset,
  () => {
    // Preserve current playback time across scenario switches
    desiredTime.value = animationSettings.value.currentTime;
    loadTrips();
  },
);

// === MODE CHANGE ===
watch(
  () => props.mode,
  () => {
    animation.stop();
    setTimeout(() => animation.start(), 150);
  },
);

// === SYNC PARENT → CHILD ===
watch(
  () => animationSettings.value.isPlaying,
  (playing) => (playing ? animation.play() : animation.pause()),
  { immediate: true },
);

watch(
  () => animationSettings.value.speed,
  (speed) => (animation.speed.value = speed),
  { immediate: true },
);

watch(
  () => animationSettings.value.currentTime,
  (time) => (animation.currentTime.value = time),
  { immediate: true },
);

// === SYNC CHILD → PARENT (animation loop) ===
watch(animation.currentTime, (time) => {
  animationSettings.value.currentTime = time;
});

// === EMIT TIME RANGE ONCE ===
watch(
  () => [tripData.minTime.value, tripData.maxTime.value],
  ([min, max]) => {
    if (min != null && max != null) {
      emit("update:timeRange", { min, max });

      const clamp = (v: number) => Math.max(min, Math.min(max, v));
      if (!hasInitializedTime.value) {
        // First load: start at min
        animationSettings.value.currentTime = min;
        animation.currentTime.value = min;
        hasInitializedTime.value = true;
      } else {
        // Dataset switch: keep same timestamp (clamped to new range)
        const target = desiredTime.value ?? animationSettings.value.currentTime;
        const nextTime = clamp(target);
        animationSettings.value.currentTime = nextTime;
        animation.currentTime.value = nextTime;
      }
    }
  },
  { immediate: true },
);
</script>

<style scoped>
button {
  padding: 6px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  background: #fff;
  cursor: pointer;
  font-size: 13px;
}
button:hover {
  background: #f0f0f0;
}
button:active {
  background: #e0e0e0;
}
label {
  font-size: 13px;
  font-weight: 500;
}
select,
input[type="range"] {
  font-size: 13px;
}
</style>