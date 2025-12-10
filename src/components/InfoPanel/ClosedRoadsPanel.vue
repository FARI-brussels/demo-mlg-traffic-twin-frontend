<template>
  <div class="panel ">
    <div class="panel-section">
      <!-- Scenario Tabs -->
      <div class="scenario-tabs">
        <button
          v-for="scenario in scenarios"
          :key="scenario.id"
          class="scenario-tab"
          :class="{ active: scenario.id === activeScenarioId }"
          @click="activeScenarioId = scenario.id"
        >
          <span class="scenario-name">{{ scenario.name }}</span>
          <button
            v-if="scenarios.length > 1"
            class="scenario-delete"
            type="button"
            @click.stop="deleteScenario(scenario.id)"
            aria-label="Delete scenario"
          >
            ×
          </button>
        </button>

        <button
          class="scenario-tab add-tab color-primary"
          type="button"
          @click="addScenario"
          aria-label="Add scenario"
          :disabled="scenarios.length >= 2"
        >
        <span class="color-primary">+</span>  
        </button>
      </div>

      <transition name="panel" mode="out-in">
        <div
          v-if="!selectedPreview && !isAlreadyClosed"
          key="placeholder"
          class="placeholder"
        >
          <span>Select a road on the map to add it to the closed list.</span>
        </div>
      </transition>

      <transition name="panel" mode="out-in">
        <div
          v-if="selectedPreview && !isAlreadyClosed"
          key="preview"
          class="selected-preview color-primary"
        >
          <div class="preview-header"><span>Selected Road:</span></div>
          <div class="preview-body">
            <div v-if="selectedPreview.name">{{ selectedPreview.name }}</div>
            <div v-if="selectedPreview.highway">
              <strong>Type:</strong>
              {{ formatHighway(selectedPreview.highway) }}
            </div>
            <div v-if="selectedPreview.lanes">
              <strong>Lanes:</strong> {{ selectedPreview.lanes }}
            </div>
            <div v-if="selectedPreview.maxspeed">
              <strong>Speed:</strong> {{ selectedPreview.maxspeed }}
            </div>
          </div>
          <button
            @click="addSelected"
            class="btn-full bg-color-primary color-white p-xs rounded-md mt-md"
          >
            Add to closed list
          </button>
        </div>
      </transition>

      <transition name="panel" mode="out-in">
        <div
          v-if="selectedPreview && isAlreadyClosed"
          key="already"
          class="already-closed"
        >
          <FIcon name="check" width="14" height="14" />
          This road is already in the closed list.
        </div>
      </transition>
    </div>

    <div class="closed-roads-list mt-sm">
      <transition-group name="list" tag="div" class="list-container" appear>
        <div
          v-for="item in closedRoads"
          :key="item.id"
          class="closed-item bg-color-blue-light color-white border-color-blue-light"
          :class="{ 'is-selected': item.id === baseSelectedId }"
        >
          <span class="closed-item-label">{{ item.label }}</span>
          <button
            @click="removeClosed(item.id)"
            class="closed-item-remove color-white"
            aria-label="Remove"
          >
            <font-awesome-icon class="close-icon" :icon="['fas', 'xmark']" />
            <!-- <FIcon name="cross" color="white" width="12" height="12" /> -->
          </button>
        </div>
      </transition-group>

      <transition name="fade">
        <div v-if="closedRoads.length === 0" key="empty" class="empty-state">
          No roads closed yet.
        </div>
      </transition>

      <transition name="fade">
        <div v-if="deviations.loading.value" class="loading-overlay">
          <svg class="spinner" viewBox="0 0 40 40" width="32" height="32">
            <circle
              cx="20"
              cy="20"
              r="16"
              fill="none"
              stroke="currentColor"
              stroke-width="4"
              stroke-linecap="round"
              stroke-dasharray="30 90"
            />
          </svg>
          <span class="color-blue">Loading deviations...</span>
        </div>
      </transition>
    </div>

    <button
      @click="handleGetDeviations"
      :disabled="deviations.loading.value"
      class="btn-full bg-color-primary color-white p-xs rounded-md mt-md"
    >
      {{ deviations.loading.value ? "Loading…" : "Refresh deviations" }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { useAppStore } from "@/stores";
import { useDeviations } from "@/composables/useDeviations";
import { updateFcdFilterShape } from "@/utils/createFCDFilter";
import type {
  ClosedRoad,
  NetworkFeatureProperties,
  ClosedRoadScenario,
} from "@/types";
import { FIcon } from "fari-component-library";

const props = defineProps<{
  selectedId: string | null;
  selectedProps: NetworkFeatureProperties | null;
  loading: boolean;
}>();

const emit = defineEmits<{
  "closed-roads-changed": [closedRoads: ClosedRoad[]];
  "scenarios-changed": [scenarios: ClosedRoadScenario[], activeId: string];
  deselect: [];
}>();

const store = useAppStore();
const deviations = useDeviations();

const scenarios = ref<ClosedRoadScenario[]>([
  {
    id: "scenario-1",
    name: "Scenario 1",
    closedRoads: [],
  },
]);
const activeScenarioId = ref<string>("scenario-1");

const activeScenario = computed(() =>
  scenarios.value.find((s) => s.id === activeScenarioId.value) ??
  scenarios.value[0],
);

const closedRoads = computed<ClosedRoad[]>({
  get() {
    return activeScenario.value?.closedRoads ?? [];
  },
  set(value) {
    if (!activeScenario.value) return;
    activeScenario.value.closedRoads = value;
    updateFilterAndEmit();
  },
});

// Watch for network changes and reload deviations
watch(() => store.networkFeatures, async (newNetworkFeatures) => {
  if (newNetworkFeatures) {
    await loadDeviationsForNetwork();
  }
}, { immediate: false });

const selectedPreview = computed(() => {
  if (!props.selectedId || !props.selectedProps || !store.networkFeatures) return null;

  const laneId = props.selectedId;
  const baseEdgeId = laneId.replace(/_(\d+)$/, "");

  const edgeFeature = store.networkFeatures.features.find((f: any) => {
    const fid = String(f.properties?.id || f.properties?.osm_id || "");
    return fid === baseEdgeId;
  });

  const name = edgeFeature?.properties?.name ?? props.selectedProps.name ?? "";

  return {
    id: laneId,
    name,
    highway: props.selectedProps.highway,
    lanes: props.selectedProps.lanes,
    maxspeed: props.selectedProps.maxspeed,
  };
});

const baseSelectedId = computed(() =>
  props.selectedId ? props.selectedId.replace(/_(\d+)$/, "") : null,
);

const isAlreadyClosed = computed(() =>
  baseSelectedId.value
    ? closedRoads.value.some((x) => x.id === baseSelectedId.value)
    : false,
);

function addScenario() {
  const index = scenarios.value.length + 1;
  const id = `scenario-${index}`;
  scenarios.value.push({
    id,
    name: `Scenario ${index}`,
    closedRoads: [],
  });
  activeScenarioId.value = id;
  emitScenarios();
}

function deleteScenario(id: string) {
  if (scenarios.value.length <= 1) return;

  const idx = scenarios.value.findIndex((s) => s.id === id);
  if (idx === -1) return;

  const wasActive = activeScenarioId.value === id;
  scenarios.value.splice(idx, 1);

  if (wasActive) {
    activeScenarioId.value = scenarios.value[0]?.id ?? null;
  }
  emitScenarios();
}

function formatHighway(type: string) {
  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function addSelected() {
  if (!props.selectedId || !store.networkFeatures || isAlreadyClosed.value) return;

  const laneId = props.selectedId;
  const baseEdgeId = laneId.replace(/_(\d+)$/, "");

  const edgeFeature = store.networkFeatures.features.find((f: any) => {
    const fid = String(f.properties?.id || f.properties?.osm_id || "");
    return fid === baseEdgeId;
  });

  const name = edgeFeature?.properties?.name ?? props.selectedProps?.name ?? "";
  const label = name ? `${name} (${laneId})` : laneId;

  closedRoads.value = [...closedRoads.value, { id: baseEdgeId, label }];

  emit("deselect");
  updateFilterAndEmit();
}

function removeClosed(id: string) {
  closedRoads.value = closedRoads.value.filter((x) => x.id !== id);
  updateFilterAndEmit();
}

function emitScenarios() {
  emit("scenarios-changed", scenarios.value, activeScenarioId.value);
  store.setClosedRoadScenarios(scenarios.value, activeScenarioId.value);
}

function updateFilterAndEmit() {
  const filterShape = updateFcdFilterShape(store.networkFeatures, closedRoads.value);
  store.setFcdFilterShape(filterShape);
  emit("closed-roads-changed", closedRoads.value);
  emitScenarios();
}

async function handleGetDeviations() {
  const newDeviations = await deviations.getCurrentDeviations(
    closedRoads.value,
  );
  if (!newDeviations.length) return;

  closedRoads.value = [...closedRoads.value, ...newDeviations];
  updateFilterAndEmit();
}

const loading = ref(false);

async function loadDeviationsForNetwork() {
  loading.value = true;
  // Reset all scenarios on network change
  scenarios.value = [
    {
      id: "scenario-1",
      name: "Scenario 1",
      closedRoads: [],
    },
  ];
  activeScenarioId.value = "scenario-1";

  const newDeviations = await deviations.getCurrentDeviations([]);
  if (newDeviations.length) {
    // Pre-fill the first scenario with deviations
    scenarios.value[0].closedRoads = newDeviations;
    updateFilterAndEmit();
  }
    loading.value = false;
}

onMounted(async () => await loadDeviationsForNetwork());

defineExpose({ 
  closedRoads, 
  deviations, 
  loading,
  scenarios,
  activeScenarioId,
  });
</script>

<style scoped>
.panel {
  /* box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1); */
  padding-bottom: 3rem;
}

.panel > * + * {
  margin-top: 0.75rem;
  position: relative;
}

.list-container {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  overflow: hidden;
  position: relative;
  min-height: 40px;
}

.list-enter-active,
.list-leave-active,
.list-move {
  transition: all 0.32s cubic-bezier(0.4, 0, 0.2, 1);
}
.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateY(-12px) scale(0.95);
}
.list-leave-active {
  position: absolute;
  width: 100%;
  pointer-events: none;
}

.placeholder,
.already-closed {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-style: italic;
}

.preview-header {
  font-weight: 600;
  margin-bottom: 0.5rem;
}
.preview-body {
  line-height: 1.4;
  margin-bottom: 0.75rem;
}
.preview-body div {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.closed-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.75rem;
  padding: 0.5rem 1rem;
  transition: all 0.2s ease;
  justify-content: space-between;
}

.closed-item-remove {
  background: transparent;
}


.closed-item.is-selected {
  outline: 2px solid #fff;
  outline-offset: -1px;
}

.empty-state {
  color: rgba(255, 255, 255, 0.6);
  font-style: italic;
  text-align: center;
}

.panel-section {
  min-height: 60px;
  position: relative;
  overflow: hidden;
}

.scenario-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.scenario-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.7rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  background: rgba(0, 0, 0, 0.15);
  color: #fff;
  font-size: 0.8rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.scenario-tab.active {
  background: #2563eb;
  border-color: #93c5fd;
}

.scenario-tab.add-tab {
  font-weight: 700;
  background: transparent;
  border-style: dashed;
  font-size: 1.5rem;
}

.scenario-name {
  max-width: 7rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scenario-delete {
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 0.9rem;
  line-height: 1;
}

/* .placeholder,
.selected-preview,
.already-closed {
  padding: 0.75rem;
  border-radius: 0.5rem;
} */

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.panel-enter-active,
.panel-leave-active {
  transition: all 0.32s cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;
}
.panel-enter-from,
.panel-leave-to {
  opacity: 0;
  transform: translateY(-8px);
  max-height: 0;
  padding-top: 0 !important;
  padding-bottom: 0 !important;
  margin-top: 0 !important;
  margin-bottom: 0 !important;
}
.panel-enter-to,
.panel-leave-from {
  opacity: 1;
  transform: translateY(0);
  max-height: 300px;
  padding-top: inherit;
  padding-bottom: inherit;
  margin-top: inherit;
  margin-bottom: inherit;
}

/* ----- SPINNER ----- */
.loading-overlay {
  position: absolute;
  inset: 0;
  backdrop-filter: blur(20px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  color: #fff;
  font-size: 0.9rem;
  border-radius: 0.75rem;
  z-index: 10;
  pointer-events: none;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.spinner {
  animation: spin 1s linear infinite;
}
.spinner circle {
  stroke: #fff;
}


.sidebar.expanded {
  width: 35%;
  min-width: 20rem;
}

</style>
