import { defineStore } from "pinia";
import { ref, computed, shallowRef } from "vue";
import type {
  NetworkFeatureCollection,
  SumoNetworkData,
  CongestionFeatureCollection,
  MultiScenarioMetricsReport,
  SimulationScenarioInput,
} from "@/types";

export const useAppStore = defineStore("app", () => {
  // Use shallowRef for large data structures to prevent deep reactivity overhead
  // This significantly improves performance for large datasets
  const networkData = shallowRef<SumoNetworkData | null>(null);
  // Keep raw JSON strings to avoid parsing all scenarios up-front (big speed-up for multi-scenario runs)
  const rawTripsJsonByScenario = shallowRef<Record<string, string>>({});
  const congestionByScenario = shallowRef<
    Record<string, CongestionFeatureCollection | null>
  >({});

  // Regular refs for smaller data and primitives
  const netXmlContent = ref<string | null>(null);
  const routes = ref<string | null>(null);
  const metrics = ref<MultiScenarioMetricsReport | null>(null);

  // UI state
  const use3D = ref(false);
  const engine3D = ref<"mapbox" | "deck">("mapbox");
  const closedRoadScenarios = ref<SimulationScenarioInput[]>([
    { name: "scenario_1", description: "", closed_edges: [] },
  ]);
  const activeClosedRoadScenarioName = ref<string | null>("scenario_1");
  const insertionRate = ref(3000);
  const resultViewMode = ref<"visualization" | "analysis">("analysis");
  const fcdFilterShape = ref<any>(null);
  const activeResultScenarioName = ref<string | null>(null);

  // Computed: flat feature collection combining all network features (for bounds, lookups)
  const networkFeatures = computed<NetworkFeatureCollection | null>(() => {
    if (!networkData.value) return null;
    return {
      type: "FeatureCollection",
      features: [
        ...(networkData.value.lanes?.features || []),
        ...(networkData.value.arrows?.features || []),
        ...(networkData.value.junctions?.features || []),
      ],
    } as NetworkFeatureCollection;
  });

  // Computed getters
  const hasNetworkData = computed(
    () => !!networkData.value && !!netXmlContent.value,
  );

  const hasSimulationResults = computed(
    () =>
      Object.keys(rawTripsJsonByScenario.value || {}).some(
        (k) => !!rawTripsJsonByScenario.value[k],
      ),
  );

  const hasAnalysisData = computed(
    () =>
      !!(
        metrics.value ||
        Object.keys(congestionByScenario.value || {}).some(
          (k) => !!congestionByScenario.value[k],
        )
      ),
  );

  const currentCongestion = computed(() => {
    const name = activeResultScenarioName.value;
    if (!name) return null;
    return congestionByScenario.value?.[name] ?? null;
  });

  const bestScenarioName = computed(() => {
    return (
      metrics.value?.metadata?.best_scenario ??
      metrics.value?.scenarios?.[0]?.name ??
      activeResultScenarioName.value
    );
  });

  // Actions
  function setNetworkData(data: SumoNetworkData | null) {
    networkData.value = data;
  }

  function setNetworkXml(content: string) {
    netXmlContent.value = content;
  }

  function setRoutes(routesData: string | null) {
    routes.value = routesData;
  }

  function setSimulationResults(results: {
    rawTripsJsonByScenario?: Record<string, string>;
    congestionByScenario?: Record<string, CongestionFeatureCollection | null>;
    metrics?: MultiScenarioMetricsReport | null;
    activeResultScenarioName?: string | null;
  }) {
    if (results.rawTripsJsonByScenario !== undefined)
      rawTripsJsonByScenario.value = results.rawTripsJsonByScenario;
    if (results.metrics !== undefined) metrics.value = results.metrics;
    if (results.congestionByScenario !== undefined)
      congestionByScenario.value = results.congestionByScenario;
    if (results.activeResultScenarioName !== undefined)
      activeResultScenarioName.value = results.activeResultScenarioName;
  }

  function clearSimulationResults() {
    rawTripsJsonByScenario.value = {};
    metrics.value = null;
    congestionByScenario.value = {};
    activeResultScenarioName.value = null;
  }

  function setActiveResultScenarioName(name: string | null) {
    activeResultScenarioName.value = name;
  }

  function setClosedRoadScenarios(
    scenarios: SimulationScenarioInput[],
    activeName?: string | null,
  ) {
    closedRoadScenarios.value = scenarios;
    if (activeName !== undefined) {
      activeClosedRoadScenarioName.value = activeName;
    }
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
    networkData,
    networkFeatures,
    netXmlContent,
    routes,
    rawTripsJsonByScenario,
    metrics,
    congestionByScenario,
    use3D,
    engine3D,
    closedRoadScenarios,
    activeClosedRoadScenarioName,
    activeResultScenarioName,
    insertionRate,
    resultViewMode,
    fcdFilterShape,

    // Getters
    hasNetworkData,
    hasSimulationResults,
    hasAnalysisData,
    currentCongestion,
    bestScenarioName,

    // Actions
    setNetworkData,
    setNetworkXml,
    setRoutes,
    setSimulationResults,
    clearSimulationResults,
    setActiveResultScenarioName,
    setClosedRoadScenarios,
    setInsertionRate,
    setResultViewMode,
    setFcdFilterShape,
    set3DMode,
    set3DEngine,
  };
});
