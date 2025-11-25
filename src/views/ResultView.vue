<template>
  <div class="results-view">
    <!-- Main visualization area -->
    <div class="visualization-container">
      <div v-if="simulation.loading.value" class="loading-overlay">
        <div class="loading-content">
          <div class="loading-spinner"></div>
          <p class="loading-title">{{ simulation.loadingStatus.value }}</p>
          <div class="loading-progress">
            <div class="loading-progress-bar" :style="{ width: progressWidth }"></div>
          </div>
        </div>
      </div>

      <template v-else>
        <Suspense>
          <UnifiedVisualization
            v-if="store.resultViewMode === 'visualization'"
            :dataset="store.scenario"
            :mode="visualizationMode"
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
      </template>
    </div>

    <!-- Reusable Sidebar -->
    <SideBar 
      :items="sidebarItems" 
      :default-collapsed="false"
      v-slot="{ activePanel }"
    >
      <!-- Download Panel -->
      <div v-show="activePanel === 'download'" class="panel-section">
        <h3 class="panel-title">Export Simulation</h3>
        <p class="panel-description">Download all simulation data as a ZIP file for offline analysis or sharing.</p>
        <button
          @click="handleDownloadSimulation"
          class="action-btn primary"
          :disabled="isDownloading"
        >
          <font-awesome-icon :icon="['fas', isDownloading ? 'spinner' : 'download']" :spin="isDownloading" />
          {{ isDownloading ? 'Preparing...' : 'Download Simulation' }}
        </button>
      </div>

      <!-- View Mode Panel -->
      <div v-show="activePanel === 'view'" class="panel-section">
        <h3 class="panel-title">View Mode</h3>
        <div class="view-mode-buttons">
          <button
            :class="['view-mode-btn', { active: store.resultViewMode === 'visualization' }]"
            @click="store.setResultViewMode('visualization')"
          >
            <font-awesome-icon :icon="['fas', 'map-location-dot']" />
            <span>Visualization</span>
          </button>
          <button
            :class="['view-mode-btn', { active: store.resultViewMode === 'analysis' }]"
            @click="store.setResultViewMode('analysis')"
            :disabled="!hasAnalysisData"
          >
            <font-awesome-icon :icon="['fas', 'chart-line']" />
            <span>Traffic Analysis</span>
          </button>
        </div>
      </div>

      <!-- Visualization Settings Panel -->
      <div v-show="activePanel === 'settings' && store.resultViewMode === 'visualization'" class="panel-section">
        <h3 class="panel-title">Visualization Settings</h3>
        
        <div class="settings-group">
          <label class="settings-label">Scenario</label>
          <div class="radio-group">
            <label class="radio-label">
              <input type="radio" v-model="scenario" value="with" />
              <span>With roadworks</span>
            </label>
            <label class="radio-label">
              <input type="radio" v-model="scenario" value="without" />
              <span>Without roadworks</span>
            </label>
          </div>
        </div>

        <div class="settings-group">
          <label class="settings-label">Map Type</label>
          <div class="radio-group">
            <label class="radio-label">
              <input type="radio" v-model="visualizationMode" value="2D" />
              <span>2D View</span>
            </label>
            <label class="radio-label">
              <input type="radio" v-model="visualizationMode" value="3D" />
              <span>3D View</span>
            </label>
          </div>
        </div>

        <div class="settings-group">
          <label class="settings-label">Animation</label>
          <AnimationControls
            v-model:animationSettings="animationSettings"
            :timeRange="timeRange"
          />
        </div>
      </div>
    </SideBar>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from "vue";
import { useAppStore } from "@/stores";
import { useFileOperations } from "@/composables/useFileOperations";
import { useSimulation } from "@/composables/useSimulation";
import { useAppBar } from "@/composables/useAppBar";
import AnimationControls from "@/components/AnimationControls.vue";
import SideBar from "@/components/ui/SideBar.vue";
import type { SidebarItem } from "@/components/ui/SideBar.vue";

const { setAppBarVisibility } = useAppBar();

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

const isDownloading = ref(false);
const visualizationMode = ref<"2D" | "3D">("2D");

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

// Sidebar configuration
const sidebarItems = computed<SidebarItem[]>(() => [
  {
    id: 'download',
    label: 'Export',
    icon: ['fas', 'download'],
  },
  {
    id: 'view',
    label: 'View Mode',
    icon: ['fas', 'eye'],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: ['fas', 'sliders'],
  },
]);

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

<style scoped>
.results-view {
  position: relative;
  height: 100vh;
  width: calc(100vw - 10rem);
  overflow: hidden;
  padding: 0 8rem
}

.visualization-container {
  position: absolute;
  inset: 0;
}

.loading-overlay {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
}

.loading-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
  padding: 2rem;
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
  font-size: 1.1rem;
  font-weight: 600;
  color: #333;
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

/* Panel Content Styles */
.panel-section {
  padding: 0.5rem 0;
}

.panel-title {
  margin: 0 0 1rem 0;
  font-size: 1.4rem;
  font-weight: 600;
  color: #1976d2;
}

.panel-description {
  margin: 0 0 1.5rem 0;
  color: #666;
  line-height: 1.6;
}

.action-btn {
  width: 100%;
  padding: 0.85rem 1.5rem;
  border: none;
  border-radius: 12px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  transition: all 0.2s ease;
}

.action-btn.primary {
  background: linear-gradient(135deg, #1976d2 0%, #1565c0 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(25, 118, 210, 0.3);
}

.action-btn.primary:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(25, 118, 210, 0.4);
}

.action-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none !important;
}

.view-mode-buttons {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.view-mode-btn {
  padding: 1rem 1.25rem;
  border: 2px solid #e0e0e0;
  border-radius: 12px;
  background: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 1rem;
  font-weight: 500;
  color: #555;
  transition: all 0.2s ease;
}

.view-mode-btn:hover:not(:disabled) {
  border-color: #1976d2;
  background: rgba(25, 118, 210, 0.05);
  transform: translateX(4px);
}

.view-mode-btn.active {
  border-color: #1976d2;
  background: rgba(25, 118, 210, 0.1);
  color: #1976d2;
}

.view-mode-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.view-mode-btn svg {
  font-size: 1.3rem;
}

.settings-group {
  margin-bottom: 2rem;
}

.settings-label {
  display: block;
  margin-bottom: 0.75rem;
  font-size: 0.95rem;
  font-weight: 600;
  color: #333;
}

.radio-group {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.radio-label {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  border: 2px solid #e0e0e0;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
  background: white;
}

.radio-label:hover {
  border-color: #1976d2;
  background: rgba(25, 118, 210, 0.05);
}

.radio-label input[type="radio"] {
  width: 18px;
  height: 18px;
  cursor: pointer;
  accent-color: #1976d2;
}

.radio-label span {
  font-size: 0.95rem;
  color: #555;
  font-weight: 500;
}

.radio-label:has(input:checked) {
  border-color: #1976d2;
  background: rgba(25, 118, 210, 0.1);
}

.radio-label:has(input:checked) span {
  color: #1976d2;
}
</style>