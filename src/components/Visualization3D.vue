<template>
  <div ref="mapContainer" style="position: absolute; inset: 0"></div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { useAppStore } from "@/stores";
import { useVisualizationLayers } from "@/composables/useVisualizationLayers";
import type { MapboxOverlayInstance, VehiclePosition, Trip, CameraState } from "@/types";

const props = defineProps<{
  dataset: "with" | "without";
  currentTime: number;
  trips: Trip[];
  closedEdges: string[];
  interpolateSample: (
    trip: Trip,
    time: number,
  ) => { pos: [number, number]; angle: number } | null;
  initialCenter: [number, number];
  initialCamera?: CameraState;
}>();

const emit = defineEmits<{
  "update:camera": [camera: CameraState];
}>();

const store = useAppStore();
const mapContainer = ref<HTMLElement | null>(null);
const { createNetworkLayers } = useVisualizationLayers();

// Vehicle car assignments
const vehicleCarAssignments = new Map<string, number>();

let map: mapboxgl.Map | null = null;
let deckOverlay: MapboxOverlayInstance | null = null;

function getVehiclesData(): Record<number, VehiclePosition[]> {
  const vehiclesByCarModel: Record<number, VehiclePosition[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    7: [],
  };

  props.trips.forEach((trip) => {
    const sample = props.interpolateSample(trip, props.currentTime);
    if (sample) {
      const [lon, lat] = sample.pos;
      const elevation = 0;

      if (!vehicleCarAssignments.has(trip.id)) {
        const carNumber = Math.floor(Math.random() * 7) + 1;
        vehicleCarAssignments.set(trip.id, carNumber);
      }

      const carNumber = vehicleCarAssignments.get(trip.id)!;

      vehiclesByCarModel[carNumber].push({
        position: [lon, lat, elevation],
        angle: sample.angle + 180 || 0,
        id: trip.id,
      });
    }
  });

  return vehiclesByCarModel;
}

function updateLayers() {
  if (!deckOverlay || !map || !map.isStyleLoaded()) return;

  const vehiclesByCarModel = getVehiclesData();
  const layers: any[] = [];

  // Add network layers using composable
  const networkLayers = createNetworkLayers({
    sumoNetworkData: store.sumoNetworkData,
    closedEdges: props.closedEdges,
    showClosed: props.dataset === "with",
    deck: window.deck,
  });
  layers.push(...networkLayers);

  // Create 7 separate vehicle layers
  for (let carNumber = 1; carNumber <= 7; carNumber++) {
    layers.push(
      new (window.deck as any).ScenegraphLayer({
        id: `cars-${carNumber}`,
        data: vehiclesByCarModel[carNumber],
        scenegraph: `/cars/car${carNumber}.glb`,
        getPosition: (d: VehiclePosition) => d.position,
        getOrientation: (d: VehiclePosition) => [0, -d.angle, 90],
        sizeScale: 1,
        _lighting: "pbr",
      }),
    );
  }

  deckOverlay.setProps({ layers });
}

async function init() {
  if (!window.mapboxgl) {
    console.error("Mapbox GL JS not loaded");
    return;
  }

  (window.mapboxgl as any).accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

  const initialView = props.initialCamera || {
    longitude: props.initialCenter[0],
    latitude: props.initialCenter[1],
    zoom: 14,
    pitch: 60,
    bearing: 0,
  };

  map = new (window.mapboxgl as any).Map({
    container: mapContainer.value!,
    style: "mapbox://styles/mapbox/standard",
    center: [initialView.longitude, initialView.latitude],
    zoom: initialView.zoom,
    pitch: initialView.pitch,
    bearing: initialView.bearing,
    antialias: true,
  });

  if (!map) return;

  map.addControl(new (window.mapboxgl as any).NavigationControl(), "top-right");

  // Emit camera updates on map movement
  const emitCamera = () => {
    if (!map) return;
    const center = map.getCenter();
    emit("update:camera", {
      longitude: center.lng,
      latitude: center.lat,
      zoom: map.getZoom(),
      pitch: map.getPitch(),
      bearing: map.getBearing(),
    });
  };

  map.on("move", emitCamera);
  map.on("zoom", emitCamera);
  map.on("pitch", emitCamera);
  map.on("rotate", emitCamera);

  if (window.deck && (window.deck as any).MapboxOverlay) {
    deckOverlay = new (window.deck as any).MapboxOverlay({
      interleaved: true,
      layers: [],
    }) as MapboxOverlayInstance;
    if (map) map.addControl(deckOverlay as any);
  } else {
    console.error("MapboxOverlay not available");
  }

  if (!map) return;

  map.on("load", () => {
    map!.setConfigProperty("basemap", "showPlaceLabels", false);
    map!.setConfigProperty("basemap", "showRoadLabels", true);
    map!.setFog({
      range: [0.5, 10],
      color: "#ffffff",
      "horizon-blend": 0.1,
      "high-color": "#add8e6",
      "space-color": "#d8f2ff",
      "star-intensity": 0.0,
    });

    // Set building extrusion opacity to 1
    const layers = map!.getStyle().layers;
    for (const layer of layers!) {
      if (layer.type === "fill-extrusion" && layer.id.includes("building")) {
        map!.setPaintProperty(layer.id, "fill-extrusion-opacity", 1);
      }
    }

    updateLayers();
  });
}

function cleanup() {
  if (map) {
    map.remove();
    map = null;
  }
  deckOverlay = null;
}

onMounted(() => {
  init();
});

onBeforeUnmount(() => {
  cleanup();
});

watch(
  () => props.currentTime,
  () => {
    updateLayers();
  },
);

watch(
  () => props.dataset,
  () => {
    updateLayers();
  },
);

watch(
  () => props.closedEdges,
  () => {
    updateLayers();
  },
  { deep: true },
);
</script>