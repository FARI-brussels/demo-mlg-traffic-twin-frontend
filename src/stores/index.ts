import { defineStore } from "pinia";
import { ref, computed, shallowRef } from "vue";
import type {
  GeoJSONFeatureCollection,
  SumoNetworkData,
  TripsData,
  SimulationMetrics,
  CongestionFeatureCollection,
} from "@/types";

export const useAppStore = defineStore("app", () => {
  // Use shallowRef for large data structures to prevent deep reactivity overhead
  // This significantly improves performance for large datasets
  const netData = shallowRef<GeoJSONFeatureCollection | null>(null);
  const sumoNetworkData = shallowRef<SumoNetworkData | null>(null);
  const tripsWith = shallowRef<TripsData | null>(null);
  const tripsWout = shallowRef<TripsData | null>(null);
  const congestionWith = shallowRef<CongestionFeatureCollection | null>(null);
  const congestionWout = shallowRef<CongestionFeatureCollection | null>(null);

  // Regular refs for smaller data and primitives
  const netXmlContent = ref<string | null>(null);
  const routes = ref<string | null>(null);
  const metrics = ref<SimulationMetrics | null>(null);

  // UI state
  const use3D = ref(false);
  const engine3D = ref<"mapbox" | "deck">("mapbox");
  const scenario = ref<"with" | "without">("with");
  const closedEdges = ref<string[]>([]);
  const insertionRate = ref(3000);
  const resultViewMode = ref<"visualization" | "analysis">("analysis");
  const fcdFilterShape = ref<any>(null);

  // Computed getters
  const hasNetworkData = computed(
    () => !!netData.value && !!netXmlContent.value,
  );

  const hasSimulationResults = computed(
    () => !!(tripsWith.value || tripsWout.value),
  );

  const hasAnalysisData = computed(
    () => !!(metrics.value || (congestionWith.value && congestionWout.value)),
  );

  const currentTrips = computed(() =>
    scenario.value === "with" ? tripsWith.value : tripsWout.value,
  );

  const currentCongestion = computed(() =>
    scenario.value === "with" ? congestionWith.value : congestionWout.value,
  );

  // Actions
  function setNetworkData(data: GeoJSONFeatureCollection | null) {
    netData.value = data;
  }

  function setNetworkXml(content: string) {
    netXmlContent.value = content;
  }

  function setSumoNetworkData(data: SumoNetworkData | null) {
    sumoNetworkData.value = data;
  }

  function setRoutes(routesData: string | null) {
    routes.value = routesData;
  }

  function setSimulationResults(results: {
    tripsWith?: TripsData | null;
    tripsWout?: TripsData | null;
    metrics?: SimulationMetrics | null;
    congestionWith?: CongestionFeatureCollection | null;
    congestionWout?: CongestionFeatureCollection | null;
  }) {
    if (results.tripsWith !== undefined) tripsWith.value = results.tripsWith;
    if (results.tripsWout !== undefined) tripsWout.value = results.tripsWout;
    if (results.metrics !== undefined) metrics.value = results.metrics;
    if (results.congestionWith !== undefined)
      congestionWith.value = results.congestionWith;
    if (results.congestionWout !== undefined)
      congestionWout.value = results.congestionWout;
  }

  function clearSimulationResults() {
    tripsWith.value = null;
    tripsWout.value = null;
    metrics.value = null;
    congestionWith.value = null;
    congestionWout.value = null;
  }

  function setScenario(newScenario: "with" | "without") {
    scenario.value = newScenario;
  }

  function setClosedEdges(edges: string[]) {
    closedEdges.value = edges;
  }

  function setInsertionRate(rate: number) {
    insertionRate.value = rate;
  }

  function setResultViewMode(mode: "visualization" | "analysis") {
    resultViewMode.value = mode;
  }

  function setFcdFilterShape(shape: any) {
    fcdFilterShape.value = shape;
  }

  function set3DMode(enabled: boolean) {
    use3D.value = enabled;
  }

  function set3DEngine(engine: "mapbox" | "deck") {
    engine3D.value = engine;
  }

  return {
    // State
    netData,
    netXmlContent,
    sumoNetworkData,
    routes,
    tripsWith,
    tripsWout,
    metrics,
    congestionWith,
    congestionWout,
    use3D,
    engine3D,
    scenario,
    closedEdges,
    insertionRate,
    resultViewMode,
    fcdFilterShape,

    // Getters
    hasNetworkData,
    hasSimulationResults,
    hasAnalysisData,
    currentTrips,
    currentCongestion,

    // Actions
    setNetworkData,
    setNetworkXml,
    setSumoNetworkData,
    setRoutes,
    setSimulationResults,
    clearSimulationResults,
    setScenario,
    setClosedEdges,
    setInsertionRate,
    setResultViewMode,
    setFcdFilterShape,
    set3DMode,
    set3DEngine,
  };
});
