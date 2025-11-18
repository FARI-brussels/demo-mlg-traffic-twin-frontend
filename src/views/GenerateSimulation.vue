<template>
  <div class="app-container">
    <div class="map-container">
      <div id="map" ref="mapEl" class="map"></div>

      <div
        v-if="networkLoader.loading.value"
        class="loading-overlay bg-color-white"
      >
        <span class="loading-text">Loading road network…</span>
      </div>

      <!-- <MapLegend /> -->

      <div
        v-if="boxSelection.boxSelectMode.value"
        @mousedown="boxSelection.handleBoxSelectStart"
        @mousemove="boxSelection.handleBoxSelectMove"
        @mouseup="(e) => boxSelection.handleBoxSelectEnd(e, deckgl)"
        class="box-select-overlay"
      >
        <div
          v-if="
            boxSelection.boxSelectStart.value && boxSelection.boxSelectEnd.value
          "
          class="box-select-rectangle"
          :style="boxSelectStyle"
        ></div>
      </div>
    </div>

    <div id="info" class="sidebar color-blue rounded-sm">
      <div class="sidebar-scroll-container">
        <div class="sidebar-content">
          <!-- uncomment this when feature is available -->
          <!-- <NetworkPanel
            ref="networkPanelRef"
            :box-select-mode="boxSelection.boxSelectMode.value"
            @toggle-box-select="boxSelection.toggleBoxSelect(deckgl)"
            @network-loaded="handleNetworkLoaded"
          /> -->

          <!-- TODO: 
          explain compute all FCD: toggled it will compute car movement in all of the network, otherwise only in the  
          radius of the closed
          -->
          <h3 class="form-title">Closed Roads</h3>
          <ClosedRoadsPanel
            ref="closedRoadsPanelRef"
            :selected-id="selectedId"
            :selected-props="selectedProps"
            :loading="false"
            @closed-roads-changed="handleClosedRoadsChanged"
            @deselect="
              selectedId = null;
              selectedProps = null;
            "
          />

          <h3 class="form-title">Simulation</h3>
          <SimulationPanel
            ref="simulationPanelRef"
            :closed-roads="closedRoads"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, computed } from "vue";
import { useAppStore } from "@/stores";
import MapLegend from "@/components/MapLegend.vue";
import NetworkPanel from "@/components/InfoPanel/NetworkPanel.vue";
import ClosedRoadsPanel from "@/components/InfoPanel/ClosedRoadsPanel.vue";
import SimulationPanel from "@/components/InfoPanel/SimulationPanel.vue";
import { useBoxSelection } from "@/composables/useBoxSelection";
import { useNetworkLoader } from "@/composables/useNetworkLoader";
import { useVisualizationLayers } from "@/composables/useVisualizationLayers";
import type {
  DeckGLInstance,
  ViewState,
  ClosedRoad,
  NetworkFeatureProperties,
} from "@/types";

import { useAppBar } from "../composables/useAppBar";

const tooltip = ref<{
  visible: boolean;
  x: number;
  y: number;
  props: NetworkFeatureProperties | null;
}>({
  visible: false,
  x: 0,
  y: 0,
  props: null,
});

const { setTabs, updateTabNotification, setAppBarVisibility } = useAppBar();

onMounted(() => setAppBarVisibility(true));

const store = useAppStore();

const { createNetworkLayers, createBaseMapLayer } = useVisualizationLayers();

// Component refs
const networkPanelRef = ref<InstanceType<typeof NetworkPanel> | null>(null);
const closedRoadsPanelRef = ref<InstanceType<typeof ClosedRoadsPanel> | null>(
  null,
);
const simulationPanelRef = ref<InstanceType<typeof SimulationPanel> | null>(
  null,
);

// UI state
const selectedId = ref<string | null>(null);
const selectedProps = ref<NetworkFeatureProperties | null>(null);
const hoveredId = ref<string | null>(null);
const closedRoads = ref<ClosedRoad[]>([]);
// const networkLoading = ref(true);

// Rendering
let deckgl: DeckGLInstance | null = null;
const currentViewState = ref<ViewState | null>(null);
let hoverRafId: number | null = null;

// Box selection
const boxSelection = useBoxSelection(currentViewState, async (bbox) => {
  if (!networkPanelRef.value) return;
  await networkPanelRef.value.networkLoader.generateNetworkFromBoundingBox(
    bbox,
  );
  handleNetworkLoaded();
});

const boxSelectStyle = computed(() => ({
  left: `${Math.min(boxSelection.boxSelectStart.value.x, boxSelection.boxSelectEnd.value.x)}px`,
  top: `${Math.min(boxSelection.boxSelectStart.value.y, boxSelection.boxSelectEnd.value.y)}px`,
  width: `${Math.abs(boxSelection.boxSelectEnd.value.x - boxSelection.boxSelectStart.value.x)}px`,
  height: `${Math.abs(boxSelection.boxSelectEnd.value.y - boxSelection.boxSelectStart.value.y)}px`,
}));

function handleClosedRoadsChanged(newClosedRoads: ClosedRoad[]) {
  closedRoads.value = newClosedRoads;
  if (deckgl) deckgl.setProps({ layers: renderLayers() });
}

function handleNetworkLoaded() {
  if (!deckgl || !store.netData) return;

  deckgl.setProps({ layers: renderLayers() });
  fitToGeojson(store.netData);
}

function renderLayers(): any[] {
  const layers: any[] = [];

  const baseMap = createBaseMapLayer(window.deck);
  layers.push(baseMap);

  if (closedRoadsPanelRef.value?.deviations.deviationsData.value) {
    layers.push(
      new (window.deck as any).GeoJsonLayer({
        id: "deviations",
        data: closedRoadsPanelRef.value.deviations.deviationsData.value,
        pickable: false,
        stroked: true,
        filled: false,
        lineWidthUnits: "pixels",
        getLineWidth: 4,
        getLineColor: [255, 0, 0, 255],
      }),
    );
  }

  if (store.sumoNetworkData) {
    const sumoLayers = createNetworkLayers({
      sumoNetworkData: store.sumoNetworkData,
      closedEdges: closedRoads.value.map((x) => x.id),
      showClosed: true,
      deck: window.deck,
      onHover: (info: any) => {
        if (hoverRafId) cancelAnimationFrame(hoverRafId);
        hoverRafId = requestAnimationFrame(() => {
          const id = info.object
            ? String(info.object.properties.id || info.object.properties.osm_id)
            : null;
          if (id !== hoveredId.value) {
            hoveredId.value = id;
            deckgl?.setProps({ layers: renderLayers() });
          }
        });
      },
      onClick: (info: any) => {
        if (!info.object) {
          tooltip.value.visible = false;
          return;
        }

        const props = info.object.properties;
        const id = String(props.id || props.osm_id);

        selectedId.value = id;
        selectedProps.value = props;

        deckgl?.setProps({ layers: renderLayers() });
      },
      getClosedPredicate: (props) => {
        const laneId = String((props && (props.id || props.osm_id)) || "");
        const baseLaneId = laneId.replace(/_\d+$/, "");
        return closedRoads.value.some((entry) => {
          const closedId = String(entry.id || "");
          if (!closedId) return false;
          return closedId === laneId || closedId === baseLaneId;
        });
      },
      getSelectedId: () => selectedId.value,
      getHoveredId: () => hoveredId.value,
      updateTriggers: {
        getFillColor: [
          selectedId.value,
          closedRoads.value.map((x) => x.id).join(","),
        ],
        getLineColor: [hoveredId.value],
      },
    });
    layers.push(...sumoLayers);
  }

  return layers;
}

function computeBoundsFromGeojson(gj: any) {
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

  for (const f of gj.features || []) {
    const g = f.geometry;
    if (g && g.coordinates) visitCoords(g.coordinates);
  }

  return { minX, minY, maxX, maxY };
}

function fitToGeojson(gj: any) {
  const { minX, minY, maxX, maxY } = computeBoundsFromGeojson(gj);
  if (!isFinite(minX)) return;

  const viewState: ViewState = {
    longitude: (minX + maxX) / 2,
    latitude: (minY + maxY) / 2,
    zoom: 13,
    pitch: 0,
    bearing: 0,
  };
  currentViewState.value = viewState;
  deckgl?.setProps({ viewState: currentViewState.value });
}

const networkLoader = useNetworkLoader();

onMounted(async () => {
  //remove this when re-adding networkpanel
  await networkLoader.loadAvailableNetworks();
  networkLoader.selectedNetwork.value = "tulipe";
  await networkLoader.loadSelectedNetwork();

  const initialViewState: ViewState = {
    longitude: 4.377,
    latitude: 50.8266,
    zoom: 13.43,
    pitch: 0,
    bearing: 0,
  };
  // const initialViewState: ViewState = {
  //   longitude: 4.35,
  //   latitude: 50.85,
  //   zoom: 13,
  //   pitch: 0,
  //   bearing: 0,
  // };

  currentViewState.value = initialViewState;
  const container = document.getElementById("map")!;
  const canvas = document.createElement("canvas");
  container.appendChild(canvas);

  deckgl = new (window.deck as any).Deck({
    canvas,
    views: [new window.deck.MapView({ repeat: true })],
    controller: true,
    viewState: currentViewState.value,
    onViewStateChange: ({ viewState }: { viewState: ViewState }) => {
      currentViewState.value = viewState;
      deckgl?.setProps({ viewState });
    },
  }) as DeckGLInstance;

  deckgl.setProps({ layers: renderLayers() });
});

onBeforeUnmount(() => {
  if (!deckgl) return;
  deckgl.finalize();
  deckgl = null;
});
</script>

<style scoped>
.app-container {
  display: flex;
  height: 100vh;
  overflow: hidden;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

.map-container {
  flex: 1;
  position: relative;
}

.map {
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.map canvas {
  display: block;
  width: 100% !important;
  height: 100% !important;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0.7;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
}

.loading-text {
  font-size: 1.2em;
  font-weight: 500;
  color: #333;
}

.box-select-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  cursor: crosshair;
  z-index: 15;
}

.box-select-rectangle {
  position: absolute;
  border: 2px dashed #2196f3;
  background: rgba(33, 150, 243, 0.1);
  pointer-events: none;
}

.sidebar {
  position: absolute;
  height: 85%;
  right: 2%;
  top: 10%;
  width: 20%;
  min-width: 360px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(5px);
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.sidebar-scroll-container {
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 1.5rem 0.5rem 1.5rem .5rem;
  box-sizing: border-box;
  position: relative;
  scrollbar-width: thin;
  scrollbar-color: rgba(67, 147, 222, 0.5) rgba(255, 255, 255, 0.1);
}

/* Webkit browsers (Chrome, Safari, Edge) */
.sidebar-scroll-container::-webkit-scrollbar {
  width: 8px;
}

.sidebar-scroll-container::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  margin: 8px 0;
}

.sidebar-scroll-container::-webkit-scrollbar-thumb {
  background: rgba(67, 147, 222, 0.5);
  border-radius: 10px;
  border: 2px solid transparent;
  background-clip: padding-box;
}

.sidebar-scroll-container::-webkit-scrollbar-thumb:hover {
  background: rgba(67, 147, 222, 0.7);
  border: 2px solid transparent;
  background-clip: padding-box;
}

.sidebar-content {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-height: 100%;
}

.checkbox-group {
  margin-top: 10px;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.checkbox-input {
  cursor: pointer;
}

.button-group {
  margin-top: 10px;
}

.precomputed-simulations {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.closed-roads-list {
  max-height: 220px;
  overflow: auto;
  border: 1px solid #ddd;
  padding: 4px;
}

.closed-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px;
  border-bottom: 1px solid #eee;
}

.closed-item-label {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 500;
}

.closed-item-remove {
  background: none;
  border: none;
  cursor: pointer;
  color: #a00;
  font-size: 16px;
}

.selected-edge {
  margin: 6px 0;
  color: #333;
}

.status-message {
  margin-top: 8px;
}

.status-processing {
  color: #666;
}

.status-error {
  color: #a00;
}
</style>
