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

    <!-- Controls Overlay -->
    <!-- <div
      id="controls"
      style="
        position: absolute;
        top: 12px;
        left: 12px;
        z-index: 10;
        background: rgba(255, 255, 255, 0.9);
        border-radius: 8px;
        padding: 10px 12px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
        min-width: 320px;
      "
    > -->
    <!-- 2D/3D Toggle -->
    <!-- <div
        class="row"
        style="
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 6px 0;
          padding-bottom: 8px;
          border-bottom: 1px solid #ddd;
        "
      >
        <label for="mode">Mode</label>
        <select id="mode" v-model="mode">
          <option value="2d">2D</option>
          <option value="3d">3D</option>
        </select>
      </div> -->

    <!-- Playback Controls -->
    <!-- <div
        class="row"
        style="display: flex; align-items: center; gap: 8px; margin: 6px 0"
      >
        <button @click="animation.play()">Play</button>
        <button @click="animation.pause()">Pause</button>
        <label for="speed">Speed</label>
        <select id="speed" v-model.number="animation.speed.value">
          <option :value="0.5">0.5x</option>
          <option :value="1">1x</option>
          <option :value="2">2x</option>
          <option :value="5">5x</option>
          <option :value="10">10x</option>
          <option :value="30">30x</option>
          <option :value="60">60x</option>
        </select>
      </div> -->

    <!-- Time Control -->
    <!-- <div
        class="row"
        style="display: flex; align-items: center; gap: 8px; margin: 6px 0"
      >
        <label for="time">Time</label>
        <input
          id="time"
          type="range"
          :min="tripData.minTime.value"
          :max="tripData.maxTime.value"
          step="0.1"
          v-model.number="animation.currentTime.value"
        />
        <div style="min-width: 64px; text-align: right">
          {{ animation.currentTime.value.toFixed(1) }} s
        </div>
      </div> -->
    <!-- </div> -->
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
  dataset: "with" | "without";
  mode: "2D" | "3D";
  // animationSettings: {
  //   isPlaying: boolean;
  //   speed: 0.5 | 1 | 2 | 5 | 10 | 30 | 60;
  //   currentTime: number;
  // };
}>();

const animationSettings = defineModel<{
  isPlaying: boolean;
  speed: 0.5 | 1 | 2 | 5 | 10 | 30 | 60;
  currentTime: number;
}>("animationSettings", { required: true });

// const emit = defineEmits<{
//   "update:animationSettings": [value: typeof props.animationSettings];
//   "update:timeRange": [range: { min: number; max: number }];
// }>();
const emit = defineEmits<{
  "update:timeRange": [range: { min: number; max: number }];
}>();

const store = useAppStore();
const tripData = useTripData();

// UI State
// const mode = ref<"2d" | "3d">("2d");

// Shared camera state for persistence across mode switches
const cameraState = ref<CameraState | undefined>(undefined);

function handleCameraUpdate(camera: CameraState) {
  cameraState.value = camera;
}

// Load trips data
function loadTrips() {
  const dataObj = props.dataset === "with" ? store.tripsWith : store.tripsWout;
  tripData.loadTripsFromData(dataObj);
}

// Animation controller (no-op update function since child components react to prop changes)
const animation = useAnimationController(
  tripData.minTime.value,
  tripData.maxTime.value,
  () => {}, // Child components watch currentTime and update automatically
);

// Memoized bounding box calculation - only recalculates when network data changes
let cachedBounds: [number, number] | null = null;
let lastNetData: any = null;

function calculateBounds(): [number, number] {
  // Return cached value if network data hasn't changed
  if (cachedBounds && lastNetData === store.netData) {
    return cachedBounds;
  }

  if (store.netData && Array.isArray(store.netData.features)) {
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

    for (const f of store.netData.features) {
      const g = f && f.geometry;
      if (g && "coordinates" in g) visitCoords((g as any).coordinates);
    }

    if (isFinite(minX) && isFinite(minY) && isFinite(maxX) && isFinite(maxY)) {
      const result: [number, number] = [(minX + maxX) / 2, (minY + maxY) / 2];
      cachedBounds = result;
      lastNetData = store.netData;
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

onBeforeUnmount(() => {
  animation.stop();
});

// ===== WATCHERS =====

// watch(
//   () => props.dataset,
//   () => {
//     loadTrips();
//   },
// );

// watch( () => props.mode, () => {
//   animation.stop();
//   setTimeout(() => {
//     animation.start();
//   }, 150);
// });

// watch(
//   () => props.animationSettings.isPlaying,
//   (isPlaying) => {
//     if (isPlaying) {
//       animation.play();
//     } else {
//       animation.pause();
//     }
//   },
//   { immediate: true }
// );

// watch(
//   () => props.animationSettings.speed,
//   (speed) => {
//     animation.speed.value = speed;
//   },
//   { immediate: true }
// );

onMounted(() => {
  loadTrips();
  animation.start();
});

onBeforeUnmount(() => {
  animation.stop();
});

// === DATASET CHANGE ===
watch(() => props.dataset, loadTrips);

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
      // Reset to start
      animationSettings.value.currentTime = min;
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