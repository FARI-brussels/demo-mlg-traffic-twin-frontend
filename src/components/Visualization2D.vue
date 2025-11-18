<template>
  <div ref="mapContainer" id="2Dmap" style="position: absolute; inset: 0"></div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { useAppStore } from "@/stores";
import { useVisualizationLayers } from "@/composables/useVisualizationLayers";
import type { DeckGLInstance, Trip, CameraState } from "@/types";

const props = defineProps<{
  dataset: "with" | "without";
  currentTime: number;
  trips: Trip[];
  closedEdges: string[];
  interpolateSample: (
    trip: Trip,
    time: number,
  ) => { pos: [number, number]; angle: number } | null;
  colorFromFraction: (fraction: number) => [number, number, number, number];
  initialCenter: [number, number];
  initialCamera?: CameraState;
}>();

const emit = defineEmits<{
  "update:camera": [camera: CameraState];
}>();

const store = useAppStore();
const { createNetworkLayers, createBaseMapLayer, createVehicleLayer } =
  useVisualizationLayers();

const mapContainer = ref<HTMLElement | null>(null);
let deckgl: DeckGLInstance | null = null;

function makeLayers(): any[] {
  const baseMap = createBaseMapLayer(window.deck);
  const layers: any[] = [baseMap];

  if (store.sumoNetworkData) {
    const networkLayers = createNetworkLayers({
      sumoNetworkData: store.sumoNetworkData,
      closedEdges: props.closedEdges,
      showClosed: props.dataset === "with",
      deck: window.deck,
    });
    layers.push(...networkLayers);
  }

  const vehicleLayer = createVehicleLayer(
    window.deck,
    props.trips,
    props.interpolateSample,
    props.colorFromFraction,
    props.currentTime,
  );
  layers.push(vehicleLayer);

  return layers;
}

function updateLayers() {
  if (!deckgl) return;
  deckgl.setProps({ layers: makeLayers() });
}

function init() {
  const initialViewState = props.initialCamera || {
    longitude: props.initialCenter[0],
    latitude: props.initialCenter[1],
    zoom: 13,
    pitch: 45,
    bearing: 0,
  };

  const container = document.getElementById("2Dmap")!;
  const canvas = document.createElement("canvas");
  container.appendChild(canvas);

  deckgl = new (window.deck as any).Deck({
    canvas,
    views: [new window.deck.MapView({ repeat: true })],
    controller: true,
    initialViewState,
    onViewStateChange: ({ viewState }: any) => {
      emit("update:camera", {
        longitude: viewState.longitude,
        latitude: viewState.latitude,
        zoom: viewState.zoom,
        pitch: viewState.pitch,
        bearing: viewState.bearing,
      });
    },
  }) as DeckGLInstance;

  updateLayers();
}

function cleanup() {
  if (deckgl) {
    deckgl.finalize();
    deckgl = null;
  }
}

onMounted(init);
onBeforeUnmount(cleanup);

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