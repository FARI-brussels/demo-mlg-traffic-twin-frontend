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
          <span v-if="metadata.num_closed_edges">
            🚧 {{ metadata.num_closed_edges }} closed edge(s)
          </span>
          <span> ⏱️ {{ formatDuration(metadata.simulation_duration_s) }} </span>
          <span> 🚗 Insertion rate: {{ metadata.insertion_rate }} </span>
        </div>
      </div>

      <div v-if="metrics" class="summary-box p-sm rounded-sm">
        <h4>📋 Executive Summary</h4>
        <ul>
          <li v-if="comparison.delay_increase_pct > 0">
            Road closures caused a
            <strong>{{ comparison.delay_increase_pct }}%</strong> increase in
            total delay (<strong
              >+{{ comparison.delay_increase_vh }} veh·h</strong
            >)
          </li>
          <li v-if="comparison.travel_time_increase_pct > 0">
            Average travel time increased by
            <strong>{{ comparison.travel_time_increase_min }} minutes</strong>
            (<strong>{{ comparison.travel_time_increase_pct }}%</strong>)
          </li>
          <li v-if="withClosures.avg_detour_km > 0">
            Vehicles had to detour an average of
            <strong>{{ withClosures.avg_detour_km }} km</strong>
          </li>
          <li v-if="comparison.throughput_decrease_pct < 0">
            Throughput decreased by
            <strong>{{ Math.abs(comparison.throughput_decrease_pct) }}%</strong>
            (<strong
              >{{
                withoutClosures.completed_trips - withClosures.completed_trips
              }}
              fewer trips completed</strong
            >)
          </li>
          <li v-if="comparison.co2_increase_pct > 0">
            CO₂ emissions increased by
            <strong>{{ comparison.co2_increase_kg }} kg</strong> (<strong
              >{{ comparison.co2_increase_pct }}%</strong
            >)
          </li>
        </ul>
      </div>

      <div v-if="metrics" class="impact-cards">
        <div
          v-for="card in impactCards"
          :key="card.key"
          class="impact-card rounded-sm"
          :class="card.key"
        >
          <div class="card-icon">{{ card.icon }}</div>
          <div class="card-content">
            <div class="card-label">{{ card.label }}</div>
            <div class="card-value">
              {{ card.value }}
              <span class="unit">{{ card.unit }}</span>
            </div>
            <div class="card-change" :class="getChangeClass(card.change)">
              {{ card.changeLabel }}
            </div>
          </div>
        </div>
      </div>

      <div v-if="metrics" class="comparison-section p-sm rounded-sm">
        <h3>Detailed Comparison</h3>

        <div class="comparison-grid">
          <div
            v-for="group in comparisonTables"
            :key="group.title"
            class="metric-group"
          >
            <h4>{{ group.icon }} {{ group.title }}</h4>

            <table class="metrics-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th class="scenario-col baseline">Without Closures</th>
                  <th class="scenario-col impacted">With Closures</th>
                  <th class="delta-col">Δ</th>
                </tr>
              </thead>

              <tbody>
                <tr v-for="row in group.rows" :key="row.label">
                  <td>{{ row.label }}</td>
                  <td class="baseline">{{ row.baseline }}</td>
                  <td class="impacted">{{ row.impacted }}</td>
                  <td
                    class="delta"
                    :class="[
                      row.changePct != null
                        ? getChangeClass(row.changePct)
                        : '',
                      { highlight: row.highlight },
                    ]"
                  >
                    {{ row.delta }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div v-if="hasCongestionData" class="congestion-maps-section rounded-sm">
        <h3 class="color-black">🗺️ Traffic Congestion Maps</h3>
        <p class="maps-subtitle">Visual comparison of traffic patterns</p>
        
        <div v-if="mapsLoading" class="maps-loading">
          <div class="loading-spinner"></div>
          <p>Loading traffic maps...</p>
        </div>
        
        <div v-else class="maps-grid">
          <div class="map-container p-md">
            <h4 class="color-black mx-auto">Without Road Closures</h4>
            <TrafficMap
              v-if="store.congestionWout"
              :congestionData="store.congestionWout"
              title="Baseline Scenario"
            />
          </div>

          <div class="map-container rounded-sm p-md">
            <h4 class="color-black">With Road Closures</h4>
            <TrafficMap
              v-if="store.congestionWith"
              :congestionData="store.congestionWith"
              title="Impact Scenario"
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
const withoutClosures = computed(
  () => metrics.value?.scenario_without_closures || {},
);
const withClosures = computed(
  () => metrics.value?.scenario_with_closures || {},
);
const comparison = computed(() => metrics.value?.comparison || {});
const metadata = computed(() => metrics.value?.metadata || {});
const hasCongestionData = computed(
  () => !!(store.congestionWith && store.congestionWout),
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

const impactCards = computed(() => [
  {
    key: "delay",
    icon: "⏱️",
    label: "Total Delay Increase",
    value: `+${comparison.value.delay_increase_vh}`,
    unit: "veh·h",
    change: comparison.value.delay_increase_pct,
    changeLabel: `${comparison.value.delay_increase_pct >= 0 ? "+" : ""}${comparison.value.delay_increase_pct}%`,
  },
  {
    key: "travel-time",
    icon: "🚗",
    label: "Avg Travel Time Increase",
    value: `+${comparison.value.travel_time_increase_min}`,
    unit: "min",
    change: comparison.value.travel_time_increase_pct,
    changeLabel: `${comparison.value.travel_time_increase_pct >= 0 ? "+" : ""}${comparison.value.travel_time_increase_pct}%`,
  },
  {
    key: "throughput",
    icon: "✅",
    label: "Throughput Change",
    value: `${comparison.value.throughput_decrease_pct >= 0 ? "+" : ""}${comparison.value.throughput_decrease_pct}`,
    unit: "%",
    change: -comparison.value.throughput_decrease_pct,
    changeLabel:
      comparison.value.throughput_decrease_pct < 0 ? "Decreased" : "Increased",
  },
  {
    key: "emissions",
    icon: "🌱",
    label: "CO₂ Emissions Increase",
    value: `+${comparison.value.co2_increase_kg}`,
    unit: "kg",
    change: comparison.value.co2_increase_pct,
    changeLabel: `${comparison.value.co2_increase_pct >= 0 ? "+" : ""}${comparison.value.co2_increase_pct}%`,
  },
]);

const comparisonTables = computed(() => [
  {
    title: "Travel Time Metrics",
    icon: "⏱️",
    rows: [
      {
        label: "Average Travel Time",
        baseline: `${withoutClosures.value.avg_travel_time_min} min`,
        impacted: `${withClosures.value.avg_travel_time_min} min`,
        delta: `+${comparison.value.travel_time_increase_min} min`,
        changePct: comparison.value.travel_time_increase_pct,
        highlight: false,
      },
      {
        label: "95th Percentile Time",
        baseline: `${withoutClosures.value.percentile_95_travel_time_min} min`,
        impacted: `${withClosures.value.percentile_95_travel_time_min} min`,
        delta: `${(
          withClosures.value.percentile_95_travel_time_min -
          withoutClosures.value.percentile_95_travel_time_min
        ).toFixed(2)} min`,
        changePct: null,
        highlight: false,
      },
      {
        label: "Total Delay",
        baseline: `${withoutClosures.value.total_delay_vh} veh·h`,
        impacted: `${withClosures.value.total_delay_vh} veh·h`,
        delta: `+${comparison.value.delay_increase_vh} veh·h`,
        changePct: comparison.value.delay_increase_pct,
        highlight: false,
      },
    ],
  },
  {
    title: "Throughput & Completion",
    icon: "📊",
    rows: [
      {
        label: "Completed Trips",
        baseline: `${withoutClosures.value.completed_trips} / ${withoutClosures.value.total_demand}`,
        impacted: `${withClosures.value.completed_trips} / ${withClosures.value.total_demand}`,
        delta: `${
          withClosures.value.completed_trips -
          withoutClosures.value.completed_trips
        }`,
        changePct: null,
        highlight: false,
      },
      {
        label: "Throughput",
        baseline: `${withoutClosures.value.throughput_pct}%`,
        impacted: `${withClosures.value.throughput_pct}%`,
        delta: `${comparison.value.throughput_decrease_pct >= 0 ? "+" : ""}${comparison.value.throughput_decrease_pct}%`,
        changePct: -comparison.value.throughput_decrease_pct,
        highlight: false,
      },
      {
        label: "Average Speed",
        baseline: `${withoutClosures.value.avg_speed_kmh} km/h`,
        impacted: `${withClosures.value.avg_speed_kmh} km/h`,
        delta: `${(
          withClosures.value.avg_speed_kmh - withoutClosures.value.avg_speed_kmh
        ).toFixed(2)} km/h`,
        changePct: null,
        highlight: false,
      },
    ],
  },
  {
    title: "Congestion Metrics",
    icon: "🚦",
    rows: [
      {
        label: "Avg Detour Length",
        baseline: "0.00 km",
        impacted: `${withClosures.value.avg_detour_km} km`,
        delta: `+${withClosures.value.avg_detour_km} km`,
        changePct: null,
        highlight: true,
      },
    ],
  },
  {
    title: "Environmental Impact",
    icon: "🌱",
    rows: [
      {
        label: "CO₂ Emissions",
        baseline: `${withoutClosures.value.co2_kg} kg`,
        impacted: `${withClosures.value.co2_kg} kg`,
        delta: `+${comparison.value.co2_increase_kg} kg`,
        changePct: comparison.value.co2_increase_pct,
        highlight: false,
      },
      {
        label: "Total Distance",
        baseline: `${withoutClosures.value.total_distance_km} km`,
        impacted: `${withClosures.value.total_distance_km} km`,
        delta: `+${(
          withClosures.value.total_distance_km -
          withoutClosures.value.total_distance_km
        ).toFixed(2)} km`,
        changePct: null,
        highlight: false,
      },
    ],
  },
]);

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

.metrics-table td.baseline {
  background: #e8f5e9;
}

.metrics-table td.impacted {
  background: #ffebee;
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