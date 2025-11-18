<template>
  <div class="bg-color-white wrapper" style="display: flex; height: 100%">
  
    <div v-if="simulation.loading.value" class="loading-container">
      <div class="loading-spinner"></div>
      <p class="loading-title">Loading Simulation {{ simulation.loading }}</p>
      <p class="loading-status">{{ simulation.loadingStatus.value }}</p>
      <div class="loading-progress">
        <div
          class="loading-progress-bar"
          :style="{ width: progressWidth }"
        ></div>
      </div>
    </div>

    <template v-else>
      <div style="flex: 1; position: relative">
        <Suspense>
          <UnifiedVisualization
            v-if="store.resultViewMode === 'visualization'"
            :dataset="store.scenario"
            :mode="visualisationMode"
            v-model:animationSettings="animationSettings"
            @update:timeRange="timeRange = $event"
          />
          <template #fallback>
            <div class="fallback-loading">
              <div class="loading-spinner"></div>
              <p>Loading visualization...</p>
            </div>
          </template>
        </Suspense>

        <Suspense>
          <MetricsDashboard v-if="store.resultViewMode === 'analysis'" />
          <template #fallback>
            <div class="fallback-loading">
              <div class="loading-spinner"></div>
              <p>Loading analysis...</p>
            </div>
          </template>
        </Suspense>
      </div>

      <div
        class="sidebar-menu bg-color-white rounded-sm color-blue"
        :style="{
          position:
            store.resultViewMode === 'analysis' ? 'relative' : 'absolute',
        }"
      >
        <div style="display: flex; flex-direction: column; gap: 8px">
          <button
            @click="handleDownloadSimulation"
            class="menu-btn btn-full bg-color-primary color-white p-xs rounded-md"
            :disabled="isDownloading"
          >
            {{ isDownloading ? "⏳ Preparing..." : "📥 Download simulation" }}
          </button>
        </div>
        <hr />

        <h3>View Mode</h3>
        <div style="display: flex; flex-direction: column; gap: 8px">
          <button
            :class="[
              'menu-btn',
              'tab-btn',
              'p-xs',
              'rounded-md',
              'color-black',
              { active: store.resultViewMode === 'visualization' },
            ]"
            @click="store.setResultViewMode('visualization')"
          >
            🗺️ Visualization
          </button>
          <button
            :class="[
              'menu-btn',
              'tab-btn',
              'p-xs',
              'rounded-md',
              'color-black',
              { active: store.resultViewMode === 'analysis' },
            ]"
            @click="store.setResultViewMode('analysis')"
            :disabled="!hasAnalysisData"
            :title="
              !hasAnalysisData
                ? 'No analysis data available for this simulation'
                : ''
            "
          >
            📊 Traffic Analysis
          </button>
        </div>
        <hr />

        <div v-if="store.resultViewMode === 'visualization'">
          <h3>Scenario</h3>
          <div style="display: flex; flex-direction: column; gap: 8px">
            <label
              v-for="{ label, value } in [
                { label: 'With roadworks', value: 'with' },
                { label: 'Without roadworks', value: 'without' },
              ]"
              :key="value"
              class="display-control"
            >
              <CustomRadio
                v-model="scenario"
                :value="value"
                name="displaySensor"
              />
              {{ label }}
            </label>
            <hr />
          </div>
          <h3> Map type </h3>
        <div style="display: flex; flex-direction: column; gap: 8px"> 
          <label
            v-for="{ label, value } in [
              { label: '2D', value: '2D' },
              { label: '3D', value: '3D' },
            ]"
            :key="value"
            class="display-control"
          >
            <CustomRadio
              v-model="visualisationMode"
              :value="value"
              name="visualisationToggle"
            />
            {{ label }}
          </label>
        </div>
          <hr />
          <div class="animation-controls" style="margin-top: 1rem">
            <AnimationControls
              v-model:animationSettings="animationSettings"
              :timeRange="timeRange"
            />
          </div>
        </div>

        <div v-if="isLoadingSecondary" class="secondary-loading">
          <small>Loading additional data...</small>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onMounted,
  ref,
  watch,
} from "vue";
import { useAppStore } from "@/stores";
import { useFileOperations } from "@/composables/useFileOperations";
import { useSimulation } from "@/composables/useSimulation";
import { useAppBar } from "@/composables/useAppBar";
import AnimationControls from "@/components/AnimationControls.vue";
import CustomRadio from "@/components/CustomRadio.vue";

const { setAppBarVisibility } = useAppBar();

// Lazy load heavy components with loading states
const UnifiedVisualization = defineAsyncComponent({
  loader: () => import("@/components/UnifiedVisualization.vue"),
  delay: 200,
  timeout: 30000,
});

const MetricsDashboard = defineAsyncComponent({
  loader: () => import("@/components/MetricsDashboard.vue"),
  delay: 200,
  timeout: 30000,
});

const store = useAppStore();
const simulation = useSimulation();
const { createSimulationZip, downloadBlob } = useFileOperations();

const isLoading = ref(false);
const isLoadingSecondary = ref(false);
const isDownloading = ref(false);

const visualisationMode = ref<"2D" | "3D">("2D");

const animationSettings = ref({
  isPlaying: true,
  speed: 1,
  currentTime: 0,
} as {
  isPlaying: boolean;
  speed: 0.5 | 1 | 2 | 5 | 10 | 30 | 60;
  currentTime: number;
});

const timeRange = ref({ min: 0, max: 100 });

const scenario = computed({
  get: () => store.scenario,
  set: (v: "with" | "without") => store.setScenario(v),
});

const hasAnalysisData = computed(() => store.hasAnalysisData);

// Calculate progress based on loading status
const progressWidth = computed(() => {
  const status = simulation.loadingStatus.value;
  if (status.includes("cache")) return "20%";
  if (status.includes("Fetching")) return "30%";
  if (status.includes("Parsing")) return "50%";
  if (status.includes("analysis")) return "70%";
  if (status.includes("Rendering")) return "85%";
  if (status.includes("Ready")) return "100%";
  return "10%";
});

watch(
  () => simulation.loadingStatus.value,
  (newStatus) => {
    isLoadingSecondary.value = newStatus.includes("analysis");
  },
);

const handleDownloadSimulation = async () => {
  isDownloading.value = true;
  try {
    const zipBlob = await createSimulationZip({
      netData: store.netData,
      sumoNetworkData: store.sumoNetworkData,
      netXmlContent: store.netXmlContent,
      tripsWith: store.tripsWith,
      tripsWout: store.tripsWout,
      metrics: store.metrics,
      congestionWith: store.congestionWith,
      congestionWout: store.congestionWout,
    });

    const filename = `simulation_${new Date().toISOString().split("T")[0]}.zip`;
    downloadBlob(zipBlob, filename);
  } catch (error) {
    console.error("Error downloading simulation:", error);
    alert("Error creating zip file. Please try again.");
  } finally {
    isDownloading.value = false;
  }
};

onMounted(async () => setAppBarVisibility(true));
</script>

<style scoped lang="scss">
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  width: 100%;
  gap: 1rem;
}

.loading-spinner {
  width: 48px;
  height: 48px;
  border: 4px solid rgba(46, 79, 191, 0.1);
  border-top-color: #2e4fbf;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.loading-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: #333;
  margin: 0;
}

.loading-status {
  font-size: 0.875rem;
  color: #666;
  margin: 0;
}

.loading-progress {
  width: 300px;
  height: 4px;
  background: rgba(46, 79, 191, 0.1);
  border-radius: 2px;
  overflow: hidden;
}

.loading-progress-bar {
  height: 100%;
  background: #2e4fbf;
  transition: width 0.3s ease;
  border-radius: 2px;
}

.fallback-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 1rem;
  color: #666;
}

.sidebar-menu h3 {
  margin: 12px 0 8px 0;
  font-size: 16px;
  font-weight: 600;
}

.wrapper {
  position: relative;
}

.sidebar-menu {
  height: 85%;
  right: 1%;
  top: 2%;
  width: 20%;
  min-width: 300px;
  padding: 1rem;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(5px);
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.sidebar-menu hr {
  border: none;
  border-top: 1px solid #ddd;
  margin: 16px 0;
}

.menu-btn {
  width: 100%;
  // border: 1px solid #ddd;
  cursor: pointer;
  font-size: 14px;
  text-align: left;
  transition: all 0.2s;
}

.menu-btn:hover:not(:disabled) {
  opacity: 0.9;
}

.menu-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.tab-btn.active {
  background-color: rgba(46, 79, 191, 0.1);
  border-color: #2e4fbf;
  color: #2e4fbf;
  font-weight: 500;
}

.control-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 14px;
  padding: 4px 0;
}

.control-label input[type="radio"],
.control-label input[type="checkbox"] {
  cursor: pointer;
}

.secondary-loading {
  margin-top: 1rem;
  padding: 0.5rem;
  background: rgba(46, 79, 191, 0.05);
  border-radius: 4px;
  text-align: center;
}

.secondary-loading small {
  color: #666;
  font-size: 0.75rem;
}

@media (max-width: 768px) {
  .sidebar-menu {
    width: 280px;
  }
}

.visualisation-mode {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.display-control {
  display: flex;
  align-items: center;
  gap: 1rem;
}
</style>
