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

      <MapLegend class="legend" />

      <div
        v-if="boxSelection.boxSelectMode.value"
        @mousedown="boxSelection.handleBoxSelectStart"
        @mousemove="boxSelection.handleBoxSelectMove"
        @mouseup="(e) => boxSelection.handleBoxSelectEnd(e, deckgl)"
        class="box-select-overlay"
      >
        <div
          v-if="boxSelection.boxSelectStart.value && boxSelection.boxSelectEnd.value"
          class="box-select-rectangle"
          :style="boxSelectStyle"
        ></div>
      </div>
    </div>

    <div
      id="info"
      class="sidebar"
      :class="{ 
        expanded: activePanel !== null,
        collapsed: sidebarCollapsed
      }"
    >
      <!-- Nav buttons on the left -->
      <div class="nav-button-group">
        <button
          class="sidebar-toggle-btn"
          @click="toggleSidebarCollapsed"
          aria-label="Toggle sidebar"
        >
          <font-awesome-icon :icon="['fas', sidebarCollapsed ? 'angles-right' : 'angles-left']" />
        </button>

        <button
          class="nav-button"
          :class="{ selected: activePanel === 'networks' }"
          @click="togglePanel('networks')"
        >
          <span class="nav-icon">
            <font-awesome-icon :icon="['fas', 'network-wired']" />
          </span>
          <span class="nav-label" v-show="!sidebarCollapsed">Networks</span>
        </button>

        <button
          class="nav-button"
          :class="{ selected: activePanel === 'roads' }"
          @click="togglePanel('roads')"
        >
          <span class="nav-icon">
            <font-awesome-icon :icon="['fas', 'road-barrier']" />
          </span>
          <span class="nav-label" v-show="!sidebarCollapsed">Closed roads</span>

        <AnimatedCountBadge
          :count="closedRoadsPanelRef?.closedRoads?.length ?? 0"
          :loading="closedRoadsPanelRef?.loading ?? false"
          :collapsed="sidebarCollapsed"
        />

        </button>

        <button
          class="nav-button"
          :class="{ selected: activePanel === 'simulation' }"
          @click="togglePanel('simulation')"
        >
          <span class="nav-icon">
            <font-awesome-icon :icon="['fas', 'robot']" />
          </span>
          <span class="nav-label" v-show="!sidebarCollapsed">Simulation</span>
        </button>
      </div>

      <div class="panel-wrapper" :class="{ open: activePanel !== null }">
        <Transition name="card-swipe">
          <div v-show="activePanel" class="panel-container" key="panel">
            <button @click="activePanel = null" class="panel-close-btn" aria-label="Close panel">
              <font-awesome-icon :icon="['fas', 'xmark']" />
            </button>

            <div class="panel-content">
              <div v-show="activePanel === 'networks'" class="panel-tab">
                <h3 class="form-title">Networks</h3>
                <NetworkPanel
                  ref="networkPanelRef"
                  :box-select-mode="boxSelection.boxSelectMode.value"
                  @toggle-box-select="boxSelection.toggleBoxSelect(deckgl)"
                  @network-loaded="handleNetworkLoaded"
                />
              </div>

              <div v-show="activePanel === 'roads'" class="panel-tab">
                <h3 class="form-title">Closed Roads</h3>
                <ClosedRoadsPanel
                  ref="closedRoadsPanelRef"
                  :selected-id="selectedId"
                  :selected-props="selectedProps"
                  :loading="false"
                  @closed-roads-changed="handleClosedRoadsChanged"
                  @deselect="selectedId = selectedProps = null"
                />
              </div>

              <div v-show="activePanel === 'simulation'" class="panel-tab">
                <h3 class="form-title">Simulation</h3>
                <SimulationPanel
                  ref="simulationPanelRef"
                  :closed-roads="closedRoads"
                />
              </div>
            </div>
          </div>
        </Transition>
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
import AnimatedCountBadge from "@/components/ui/AnimationCountedBadge.vue";
import { useBoxSelection } from "@/composables/useBoxSelection";
import { useNetworkLoader } from "@/composables/useNetworkLoader";
import { useVisualizationLayers } from "@/composables/useVisualizationLayers";
import { Deck, MapView } from "@deck.gl/core";
import { GeoJsonLayer } from "@deck.gl/layers";
import type {
  DeckGLInstance,
  ViewState,
  ClosedRoad,
  NetworkFeatureProperties,
} from "@/types";
import { useAppBar } from "../composables/useAppBar";
import { whenever } from '@vueuse/core'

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


const sidebarCollapsed = ref(true);
const toggleSidebarCollapsed = () => (sidebarCollapsed.value = !sidebarCollapsed.value);


const { createNetworkLayers, createBaseMapLayer } = useVisualizationLayers();

const networkPanelRef = ref<InstanceType<typeof NetworkPanel> | null>(null);

const closedRoadsPanelRef = ref<InstanceType<typeof ClosedRoadsPanel> | null>(
  null,
);

const simulationPanelRef = ref<InstanceType<typeof SimulationPanel> | null>(
  null,
);


const selectedId = ref<string | null>(null);
const selectedProps = ref<NetworkFeatureProperties | null>(null);
const hoveredId = ref<string | null>(null);
const closedRoads = ref<ClosedRoad[]>([]);


const activePanel = ref<'networks' | 'roads' | 'simulation' | null>(null)
const togglePanel = (panel: 'networks' | 'roads' | 'simulation') => {
  activePanel.value = activePanel.value === panel ? null : panel
}

let deckgl: DeckGLInstance | null = null;
const currentViewState = ref<ViewState | null>(null);
let hoverRafId: number | null = null;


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

  if (!deckgl || !store.networkFeatures) return;

  deckgl.setProps({ layers: renderLayers() });
  fitToGeojson(store.networkFeatures);
}

function renderLayers(): any[] {
  const layers: any[] = [];

  const baseMap = createBaseMapLayer(null);
  layers.push(baseMap);

  if (closedRoadsPanelRef.value?.deviations.deviationsData.value) {
    layers.push(
      new GeoJsonLayer({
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

  if (store.networkData) {
    const sumoLayers = createNetworkLayers({
      sumoNetworkData: store.networkData,
      closedEdges: closedRoads.value.map((x) => x.id),
      showClosed: true,
      deck, // No longer needed since we're importing directly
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

  currentViewState.value = initialViewState;
  const container = document.getElementById("map")!;
  const canvas = document.createElement("canvas");
  container.appendChild(canvas);

  deckgl = new Deck({
    canvas,
    views: [new MapView({ repeat: true })],
    controller: true,
    initialViewState: currentViewState.value,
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
/* ===========================
   Base Layout
   =========================== */
.app-container {
  display: flex;
  height: 100vh;
  overflow: hidden;
  position: fixed;
  inset: 0;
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

/* ===========================
   Overlay Elements
   =========================== */
.legend {
  position: absolute;
  bottom: 5%;
  right: 5%;
}

.loading-overlay {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.7);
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
  inset: 0;
  cursor: crosshair;
  z-index: 15;
}

.box-select-rectangle {
  position: absolute;
  border: 2px dashed #2196f3;
  background: rgba(33, 150, 243, 0.1);
  pointer-events: none;
}

/* ===========================
   Sidebar Structure
   =========================== */
.sidebar {
  position: absolute;
  height: 85%;
  left: 2%;
  top: 10%;
  width: 15rem;
  background: rgba(255, 255, 255, 0.3);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 20px;
  overflow: hidden;
  display: flex;
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.1);
}

.sidebar.collapsed {
  width: 5rem;
}

.sidebar.expanded {
  width: 32%;
  min-width: 24rem;
  max-width: 38rem;
}

/* ===========================
   Navigation Button Group
   =========================== */
.nav-button-group {
  width: 15rem;
  padding: 1.5rem 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  background: rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(10px);
  border-right: 1px solid rgba(255, 255, 255, 0.3);
  transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 2;
}

.sidebar.collapsed .nav-button-group {
  width: 5rem;
}

/* Sidebar toggle button */
.sidebar-toggle-btn {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 12px;
  background: rgba(25, 118, 210, 0.1);
  border: 1px solid rgba(25, 118, 210, 0.2);
  color: #1976d2;
  font-size: 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 1rem 0 1rem;
  transition: all 0.2s ease;
}

.sidebar-toggle-btn:hover {
  background: rgba(25, 118, 210, 0.2);
  transform: scale(1.05);
}

.sidebar-toggle-btn:active {
  transform: scale(0.95);
}

/* Navigation buttons */
.nav-button {
  position: relative;
  border: none;
  background: transparent;
  text-align: left;
  font-size: 0.95rem;
  margin: 0 0.75rem;
  padding: 0.85rem 1rem;
  border-radius: 14px;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  cursor: pointer;
  transition: all 0.2s ease;
  color: #333;
  font-weight: 500;
  white-space: nowrap;
}

.sidebar.collapsed .nav-button {
  justify-content: center;
  padding: 0.85rem;
}

.nav-button:hover {
  background: rgba(0, 0, 0, 0.06);
}

.nav-button.selected {
  background: rgba(25, 118, 210, 0.12);
  color: #1976d2;
}

.nav-button.selected:hover {
  background: rgba(25, 118, 210, 0.18);
}

.nav-icon {
  font-size: 1.35rem;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 1.35rem;
}

.nav-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: opacity 0.3s ease;
}

.sidebar.collapsed .nav-label {
  opacity: 0;
  width: 0;
}

/* ===========================
   Panel Wrapper & Container
   =========================== */
.panel-wrapper {
  position: absolute;
  left: 15rem;
  top: 0;
  width: calc(100% - 15rem);
  height: 100%;
  pointer-events: none;
  transition: left 0.4s cubic-bezier(0.4, 0, 0.2, 1), 
              width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

.sidebar.collapsed .panel-wrapper {
  left: 5rem;
  width: calc(100% - 5rem);
}

.panel-wrapper.open {
  pointer-events: auto;
}

.panel-container {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.98);
  backdrop-filter: blur(20px);
  border-radius: 0 20px 20px 0;
  box-shadow: -10px 0 35px rgba(0, 0, 0, 0.12);
  overflow: hidden;
  transform-origin: left center;
}

/* ===========================
   Panel Animations
   =========================== */
.card-swipe-enter-active,
.card-swipe-leave-active {
  transition: transform 0.45s cubic-bezier(0.32, 0, 0.1, 1), 
              opacity 0.35s ease;
}

.card-swipe-enter-from {
  transform: translateX(-110%) scale(0.94);
  opacity: 0;
}

.card-swipe-leave-to {
  transform: translateX(-110%) scale(0.94);
  opacity: 0;
}

.panel-tab {
  animation: fadeIn 0.3s ease-out;
}

@keyframes fadeIn {
  from { 
    opacity: 0; 
    transform: translateY(10px); 
  }
  to { 
    opacity: 1; 
    transform: translateY(0); 
  }
}

/* ===========================
   Panel Content
   =========================== */
.panel-close-btn {
  position: absolute;
  top: 1.25rem;
  right: 1.25rem;
  z-index: 10;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.08);
  border: none;
  font-size: 1.3rem;
  color: #666;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  backdrop-filter: blur(8px);
}

.panel-close-btn:hover {
  background: rgba(0, 0, 0, 0.12);
  color: #1976d2;
  transform: scale(1.08);
}

.panel-close-btn:active {
  transform: scale(0.92);
}

.panel-content {
  padding: 2.5rem 2rem;
  height: 100%;
  overflow-y: auto;
  position: relative;
}

.panel-content::-webkit-scrollbar {
  width: 8px;
}

.panel-content::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.04);
  border-radius: 10px;
}

.panel-content::-webkit-scrollbar-thumb {
  background: rgba(25, 118, 210, 0.3);
  border-radius: 10px;
}

.panel-content::-webkit-scrollbar-thumb:hover {
  background: rgba(25, 118, 210, 0.5);
}

.form-title {
  margin: 0 3rem 1.5rem 0;
  font-size: 1.65rem;
  font-weight: 600;
  color: #1976d2;
  letter-spacing: -0.02em;
}


</style>