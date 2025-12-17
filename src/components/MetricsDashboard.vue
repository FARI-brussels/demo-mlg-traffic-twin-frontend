<template>
  <div class="metrics-dashboard">
    <div v-if="isLoading" class="loading-state">
      <div class="loading-spinner"></div>
      <p class="loading-title">Loading analysis data...</p>
      <p class="loading-subtitle">This may take a moment for large simulations</p>
    </div>

    <div v-else-if="!metrics && !hasCongestionData" class="no-metrics">
      <p>📊 No analysis data available for this simulation</p>
      <p style="font-size: 0.9em; opacity: 0.7">
        Traffic analysis is only available for simulations run with the new
        backend version.
      </p>
    </div>

    <div v-else class="metrics-container">
      <div class="dashboard-header">
        <h2>Impact Analysis</h2>
        <div class="metadata">
          <span> ⏱️ {{ formatDuration(metadata.simulation_duration_s) }} </span>
          <span> 🚗 Insertion rate: {{ metadata.insertion_rate }} </span>
          <span v-if="bestScenarioName"> 🏁 Best: {{ bestScenarioName }} </span>
        </div>
      </div>

      <div v-if="metrics" class="comparison-section p-sm rounded-sm">
        <h3>Scenario comparison (ranked)</h3>

        <table class="metrics-table">
          <thead>
            <tr>
              <th>Metric</th>
              <th
                v-for="(s, idx) in rankedScenarios"
                :key="s.name"
                class="scenario-col"
                :class="{ best: idx === 0 }"
              >
                {{ idx + 1 }}. {{ s.name }}
              </th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="row in scenarioTableRows" :key="row.key">
              <td>{{ row.label }}</td>
              <td
                v-for="(s, idx) in rankedScenarios"
                :key="s.name"
                :class="{ best: idx === 0 }"
              >
                <div class="cell-value">{{ row.getValue(s) }}</div>
                <div
                  v-if="idx !== 0 && rankedScenarios[0] && row.getDelta"
                  class="cell-delta"
                >
                  <span class="delta-abs">
                    Δ {{ row.getDelta(s, rankedScenarios[0]).abs }}
                  </span>
                  <span
                    v-if="row.getDelta(s, rankedScenarios[0]).pct"
                    class="delta-pct"
                  >
                    ({{ row.getDelta(s, rankedScenarios[0]).pct }})
                  </span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="hasCongestionData" class="congestion-maps-section rounded-sm">
        <h3 class="color-black">🗺️ Traffic Congestion Maps</h3>
        <p class="maps-subtitle">Visual comparison of traffic patterns</p>
        
        <div v-if="mapsLoading" class="maps-loading">
          <div class="loading-spinner"></div>
          <p>Loading traffic maps...</p>
        </div>
        
        <div v-else class="maps-grid">
          <div
            v-for="(s, idx) in rankedScenarios"
            :key="s.name"
            class="map-container p-md"
          >
            <h4 class="color-black mx-auto">
              {{ idx + 1 }}. {{ s.name }}
            </h4>
            <TrafficMap
              v-if="store.congestionByScenario?.[s.name]"
              :congestionData="store.congestionByScenario[s.name]"
              :title="s.name"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, ref, watch, onMounted } from "vue";
import { useAppStore } from "@/stores";

const TrafficMap = defineAsyncComponent(() => import("./TrafficMap.vue"));

const store = useAppStore();

// Track if we're waiting for data to load
const isLoading = ref(false);
const mapsLoading = ref(true);

const metrics = computed(() => store.metrics);
const metadata = computed(() => metrics.value?.metadata || {});

const rankedScenarios = computed(() => metrics.value?.scenarios ?? []);
const bestScenario = computed(() => rankedScenarios.value?.[0] || null);
const bestScenarioName = computed(
  () =>
    metrics.value?.metadata?.best_scenario ??
    bestScenario.value?.name ??
    null,
);

const hasCongestionData = computed(
  () => rankedScenarios.value.some((s) => !!store.congestionByScenario?.[s.name]),
);

onMounted(() => {
  if (metrics.value || hasCongestionData.value) {
    isLoading.value = false;
    mapsLoading.value = false;
  } else {
    isLoading.value = true;
  }
});

watch(
  [metrics, hasCongestionData],
  ([newMetrics, newCongestion]) => {
    if (newMetrics || newCongestion) {
      isLoading.value = false;
      
      setTimeout(() => {
        mapsLoading.value = false;
      }, 300);
    }
  },
  { immediate: true }
);

const scenarioTableRows = computed(() => {
  const fmt = {
    num: (v) => (v == null || Number.isNaN(Number(v)) ? "—" : String(v)),
    num2: (v) => (v == null || Number.isNaN(Number(v)) ? "—" : Number(v).toFixed(2)),
  };

  const delta = {
    abs: (current, best) => {
      const c = Number(current);
      const b = Number(best);
      if (Number.isNaN(c) || Number.isNaN(b)) return null;
      return c - b;
    },
    pct: (current, best) => {
      const c = Number(current);
      const b = Number(best);
      if (Number.isNaN(c) || Number.isNaN(b) || b === 0) return null;
      return ((c - b) / b) * 100;
    },
    label: (d, unit = "") => {
      if (d == null) return "";
      const sign = d > 0 ? "+" : "";
      return `${sign}${Number(d).toFixed(2)}${unit}`;
    },
    labelPct: (p) => {
      if (p == null) return "";
      const sign = p > 0 ? "+" : "";
      return `${sign}${Number(p).toFixed(2)}%`;
    },
  };

  return [
    {
      key: "total_delay_vh",
      label: "Total delay",
      getValue: (s) => `${fmt.num2(s.metrics?.total_delay_vh)} veh·h`,
      getDelta: (s, best) => {
        const d = delta.abs(s.metrics?.total_delay_vh, best.metrics?.total_delay_vh);
        const p = delta.pct(s.metrics?.total_delay_vh, best.metrics?.total_delay_vh);
        return { abs: delta.label(d, " veh·h"), pct: delta.labelPct(p) };
      },
    },
    {
      key: "avg_travel_time_min",
      label: "Avg travel time",
      getValue: (s) => `${fmt.num2(s.metrics?.avg_travel_time_min)} min`,
      getDelta: (s, best) => {
        const d = delta.abs(s.metrics?.avg_travel_time_min, best.metrics?.avg_travel_time_min);
        const p = delta.pct(s.metrics?.avg_travel_time_min, best.metrics?.avg_travel_time_min);
        return { abs: delta.label(d, " min"), pct: delta.labelPct(p) };
      },
    },
    {
      key: "percentile_95_travel_time_min",
      label: "95th percentile travel time",
      getValue: (s) => `${fmt.num2(s.metrics?.percentile_95_travel_time_min)} min`,
      getDelta: (s, best) => {
        const d = delta.abs(
          s.metrics?.percentile_95_travel_time_min,
          best.metrics?.percentile_95_travel_time_min,
        );
        const p = delta.pct(
          s.metrics?.percentile_95_travel_time_min,
          best.metrics?.percentile_95_travel_time_min,
        );
        return { abs: delta.label(d, " min"), pct: delta.labelPct(p) };
      },
    },
    {
      key: "throughput_pct",
      label: "Throughput",
      getValue: (s) => `${fmt.num2(s.metrics?.throughput_pct)}%`,
      getDelta: (s, best) => {
        const d = delta.abs(s.metrics?.throughput_pct, best.metrics?.throughput_pct);
        // throughput is already a percent, so pct-of-best is less useful; show abs only
        return { abs: delta.label(d, " pp"), pct: "" };
      },
    },
    {
      key: "completed_trips",
      label: "Completed trips",
      getValue: (s) =>
        `${fmt.num(s.metrics?.completed_trips)} / ${fmt.num(s.metrics?.total_demand)}`,
      getDelta: (s, best) => {
        const d = delta.abs(s.metrics?.completed_trips, best.metrics?.completed_trips);
        return { abs: d == null ? "" : `${d > 0 ? "+" : ""}${d} trips`, pct: "" };
      },
    },
    {
      key: "avg_speed_kmh",
      label: "Avg speed",
      getValue: (s) => `${fmt.num2(s.metrics?.avg_speed_kmh)} km/h`,
      getDelta: (s, best) => {
        const d = delta.abs(s.metrics?.avg_speed_kmh, best.metrics?.avg_speed_kmh);
        const p = delta.pct(s.metrics?.avg_speed_kmh, best.metrics?.avg_speed_kmh);
        return { abs: delta.label(d, " km/h"), pct: delta.labelPct(p) };
      },
    },
    {
      key: "avg_detour_km",
      label: "Avg detour",
      getValue: (s) => `${fmt.num2(s.metrics?.avg_detour_km)} km`,
      getDelta: (s, best) => {
        const d = delta.abs(s.metrics?.avg_detour_km, best.metrics?.avg_detour_km);
        return { abs: delta.label(d, " km"), pct: "" };
      },
    },
    {
      key: "co2_kg",
      label: "CO₂ emissions",
      getValue: (s) => `${fmt.num2(s.metrics?.co2_kg)} kg`,
      getDelta: (s, best) => {
        const d = delta.abs(s.metrics?.co2_kg, best.metrics?.co2_kg);
        const p = delta.pct(s.metrics?.co2_kg, best.metrics?.co2_kg);
        return { abs: delta.label(d, " kg"), pct: delta.labelPct(p) };
      },
    },
  ];
});

function getChangeClass(percentChange) {
  if (percentChange === 0) return "neutral";
  if (percentChange > 0 && percentChange < 10) return "low-increase";
  if (percentChange >= 10 && percentChange < 30) return "medium-increase";
  if (percentChange >= 30) return "high-increase";
  return "decrease";
}

function formatDuration(seconds) {
  if (!seconds) return "N/A";
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}
</script>

<style scoped>
.metrics-dashboard {
  height: 100%;
  overflow-y: auto;
  background: #f5f5f5;
  padding: 20px;
}

.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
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

.loading-subtitle {
  font-size: 0.875rem;
  color: #666;
  margin: 0;
}

.no-metrics {
  text-align: center;
  padding: 60px 20px;
  color: #666;
}

.metrics-container {
  max-width: 1400px;
  margin: 0 auto;
}

.dashboard-header {
  padding: 24px;
  border-radius: 8px;
  margin-bottom: 24px;
}

.dashboard-header h2 {
  margin: 0 0 12px 0;
  color: #333;
}

.metadata {
  display: flex;
  gap: 24px;
  font-size: 0.9em;
  color: #666;
  flex-wrap: wrap;
}

.summary-box {
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.5);
  margin-bottom: 24px;
}

.summary-box h4 {
  margin: 0 0 16px 0;
  color: #1976d2;
  font-size: 1.2rem;
}

.summary-box ul {
  margin: 0;
  padding-left: 20px;
}

.summary-box li {
  margin-bottom: 10px;
  line-height: 1.6;
  color: #555;
}

.summary-box strong {
  color: #333;
}

.impact-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 20px;
  margin-bottom: 32px;
}

.impact-card {
  background: white;
  padding: 20px;
  display: flex;
  gap: 16px;
  align-items: start;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.impact-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.card-icon {
  font-size: 2em;
  line-height: 1;
}

.card-content {
  flex: 1;
}

.card-label {
  font-size: 0.85em;
  color: #666;
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.card-value {
  font-size: 1.8em;
  font-weight: bold;
  color: #333;
  margin-bottom: 4px;
}

.card-value .unit {
  font-size: 0.5em;
  font-weight: normal;
  color: #999;
}

.card-change {
  font-size: 0.9em;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 4px;
  display: inline-block;
}

.card-change.low-increase {
  background: #fff3cd;
  color: #856404;
}

.card-change.medium-increase {
  background: #ffe5b4;
  color: #d97706;
}

.card-change.high-increase {
  background: #ffcccc;
  color: #c92a2a;
}

.card-change.decrease {
  background: #d4edda;
  color: #155724;
}

.card-change.neutral {
  background: #e9ecef;
  color: #495057;
}

.comparison-section {
  margin-bottom: 24px;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.5);
}

.comparison-section h3 {
  margin: 0 0 24px 0;
  color: #1976d2;
  font-size: 1.2rem;
}

.comparison-grid {
  display: grid;
  gap: 24px;
}

.metric-group h4 {
  margin: 0 0 12px 0;
  color: #555;
  font-size: 1em;
}

.metrics-table {
  width: 100%;
  font-size: 0.9em;
  background-color: white;
  border-radius: 8px;
  overflow: hidden;
}

.metrics-table th,
.metrics-table td {
  padding: 12px;
  text-align: left;
  border-bottom: 1px solid #f0f0f0;
}

.metrics-table tbody tr:last-child td {
  border-bottom: none;
}

.metrics-table th {
  background: #f8f9fa;
  font-weight: 600;
  color: #555;
  font-size: 0.85em;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.metrics-table td.best,
.metrics-table th.best {
  background: #e8f5e9;
}

.cell-value {
  font-weight: 600;
}

.cell-delta {
  margin-top: 2px;
  font-size: 0.82em;
  opacity: 0.75;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.metrics-table td.delta {
  font-weight: 600;
}

.metrics-table td.delta.low-increase {
  color: #d97706;
}

.metrics-table td.delta.medium-increase {
  color: #ea580c;
}

.metrics-table td.delta.high-increase {
  color: #c92a2a;
}

.metrics-table td.delta.highlight {
  background: #fff3cd;
}

.scenario-col {
  width: 150px;
}

.delta-col {
  width: 120px;
}

.congestion-maps-section {
  background: white;
  padding: 24px;
  margin-top: 32px;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 12px;
}

.congestion-maps-section h3 {
  margin: 0 0 8px 0;
  color: #1976d2;
}

.maps-subtitle {
  color: #666;
  font-size: 0.9em;
  margin: 0 0 20px 0;
}

.maps-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  gap: 1rem;
  color: #666;
}

.maps-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}

.map-container {
  min-height: 500px;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  align-items: center;
  overflow: hidden;
  background: #f9f9f9;
  border-radius: 8px;
  padding: 16px;
}

.map-container h4 {
  margin: 0;
  padding: 12px 0px;
  background-color: transparent;
  font-size: 1em;
  font-weight: 600;
  color: #333;
}

@media (max-width: 768px) {
  .metrics-dashboard {
    padding: 12px;
  }

  .impact-cards {
    grid-template-columns: 1fr;
  }

  .maps-grid {
    grid-template-columns: 1fr;
  }

  .map-container {
    min-height: 400px;
  }

  .metrics-table {
    font-size: 0.8em;
  }

  .metrics-table th,
  .metrics-table td {
    padding: 8px 4px;
  }

  .metadata {
    flex-direction: column;
    gap: 8px;
  }
}
</style>