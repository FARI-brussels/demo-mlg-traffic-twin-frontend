<template>
  <div ref="mapContainer" style="position: absolute; inset: 0"></div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { useAppStore } from "@/stores";
import { useVisualizationLayers } from "@/composables/useVisualizationLayers";
import type { MapboxOverlayInstance, VehiclePosition, Trip, CameraState } from "@/types";

// Correct imports for deck.gl v9 + Vite
import mapboxgl, { NavigationControl } from "mapbox-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";           // Correct path in v9
import { ScenegraphLayer } from "@deck.gl/mesh-layers";

const props = defineProps<{
  dataset: "with" | "without";
  currentTime: number;
  trips: Trip[];
  closedEdges: string[];
  interpolateSample: (trip: Trip, time: number) => { pos: [number, number]; angle: number } | null;
  initialCenter: [number, number];
  initialCamera?: CameraState;
}>();

const emit = defineEmits<{
  "update:camera": [camera: CameraState];
}>();

const store = useAppStore();
const mapContainer = ref<HTMLElement | null>(null);
const { createNetworkLayers } = useVisualizationLayers();

// Persistent car model assignment
const vehicleCarAssignments = new Map<string, number>();

let map: mapboxgl.Map | null = null;
let deckOverlay: MapboxOverlayInstance | null = null;

function getVehiclesData(): Record<number, VehiclePosition[]> {
  const vehiclesByCarModel: Record<number, VehiclePosition[]> = {
    1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [],
  };

  props.trips.forEach((trip) => {
    const sample = props.interpolateSample(trip, props.currentTime);
    if (!sample) return;

    const [lon, lat] = sample.pos;
    const elevation = 0;

    if (!vehicleCarAssignments.has(trip.id)) {
      vehicleCarAssignments.set(trip.id, Math.floor(Math.random() * 7) + 1);
    }

    const carNumber = vehicleCarAssignments.get(trip.id)!;

    vehiclesByCarModel[carNumber].push({
      position: [lon, lat, elevation],
      angle: (sample.angle + 180) % 360 || 0,
      id: trip.id,
    });
  });

  return vehiclesByCarModel;
}

function updateLayers() {
  if (!deckOverlay || !map || !map.isStyleLoaded()) return;

  const vehiclesByCarModel = getVehiclesData();
  const layers: any[] = [];

  // Network layers
  const networkLayers = createNetworkLayers({
    sumoNetworkData: store.sumoNetworkData,
    closedEdges: props.closedEdges,
    showClosed: props.dataset === "with",
    deck: (deckOverlay as any).deck, // deck instance is available here
  });
  layers.push(...networkLayers);

  // Vehicle layers
  for (let carNumber = 1; carNumber <= 7; carNumber++) {
    if (vehiclesByCarModel[carNumber].length === 0) continue;

    layers.push(
      new ScenegraphLayer({
        id: `cars-${carNumber}`,
        data: vehiclesByCarModel[carNumber],
        scenegraph: `/cars/car${carNumber}.glb`,
        getPosition: (d: VehiclePosition) => d.position,
        getOrientation: (d: VehiclePosition) => [0, -d.angle, 90],
        sizeScale: 1.5,
        _lighting: "pbr",
      })
    );
  }

  deckOverlay.setProps({ layers });
}

function init() {
  mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

  const initialView = props.initialCamera || {
    longitude: props.initialCenter[0],
    latitude: props.initialCenter[1],
    zoom: 14,
    pitch: 60,
    bearing: 0,
  };

  map = new mapboxgl.Map({
    container: mapContainer.value!,
    style: "mapbox://styles/mapbox/standard",
    center: [initialView.longitude, initialView.latitude],
    zoom: initialView.zoom,
    pitch: initialView.pitch,
    bearing: initialView.bearing,
    antialias: true,
  });

  map.addControl(new NavigationControl(), "top-right");

  // Camera sync to parent
  const emitCamera = () => {
    if (!map) return;
    const c = map.getCenter();
    emit("update:camera", {
      longitude: c.lng,
      latitude: c.lat,
      zoom: map.getZoom(),
      pitch: map.getPitch(),
      bearing: map.getBearing(),
    });
  };
  ["moveend", "zoomend", "pitchend", "rotateend"].forEach((ev) =>
    map.on(ev as any, emitCamera)
  );

  // Deck.gl overlay
  deckOverlay = new MapboxOverlay({
    interleaved: true,
    layers: [],
  });
  map.addControl(deckOverlay);

  map.on("load", () => {
    map.setConfigProperty("basemap", "showPlaceLabels", false);
    map.setConfigProperty("basemap", "showRoadLabels", true);

    map.setFog({
      range: [0.5, 10],
      color: "#ffffff",
      "horizon-blend": 0.1,
      "high-color": "#add8e6",
      "space-color": "#d8f2ff",
      "star-intensity": 0,
    });

    // Full building opacity
    map.getStyle().layers.forEach((layer) => {
      if (layer.type === "fill-extrusion" && layer.id.includes("building")) {
        map.setPaintProperty(layer.id, "fill-extrusion-opacity", 1);
      }
    });

    updateLayers();
  });
}

function cleanup() {
  map?.remove();
  map = null;
  deckOverlay = null;
}

onMounted(() => init());
onBeforeUnmount(() => cleanup());

watch(() => props.currentTime, updateLayers);
watch(() => props.dataset, updateLayers);
watch(() => props.closedEdges, updateLayers, { deep: true });
</script>

<style scoped>
/* Optional: hide Mapbox logo/attribution if you have a paid plan */
:deep(.mapboxgl-ctrl-logo),
:deep(.mapboxgl-ctrl-attrib) {
  display: none !important;
}
</style>