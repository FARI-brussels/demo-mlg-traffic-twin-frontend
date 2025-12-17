import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { useAppStore } from "@/stores";
import { useFileOperations } from "./useFileOperations";
import type {
  CongestionFeatureCollection,
  MultiScenarioMetricsReport,
  SimulationScenarioInput,
} from "@/types";

// Cache for loaded simulations
const simulationCache = new Map<string, any>();

export function useSimulation() {
  const store = useAppStore();
  const router = useRouter();
  const { readBackendError, createZipFromXml, extractFromZip } =
    useFileOperations();

  const loading = ref(false);
  const error = ref<string>("");
  const loadingStatus = ref<string>("");

  function timeToSeconds(timeString: string): number {
    const [h, m, s] = timeString.split(":").map(Number);
    return h * 3600 + m * 60 + s;
  }

  async function runSimulation(params: {
    startTime: string;
    stopTime: string;
    scenarios: SimulationScenarioInput[];
    insertionRate?: number;
    computeAllFcd?: boolean;
    simulationMode?: "hybrid" | "microscopic" | "mesoscopic";
  }): Promise<void> {
    loading.value = true;
    error.value = "";
    loadingStatus.value = "Preparing simulation...";

    try {
      if (!store.netXmlContent) {
        throw new Error(
          "No network loaded. Please select or upload a network first.",
        );
      }

      const scenarios = Array.isArray(params.scenarios) ? params.scenarios : [];
      if (scenarios.length < 1) {
        throw new Error("Please provide at least one scenario.");
      }
      if (scenarios.length > 5) {
        throw new Error("The backend accepts up to 5 scenarios.");
      }
      const names = scenarios.map((s) => String(s?.name || "").trim());
      if (names.some((n) => !n)) {
        throw new Error("Each scenario must have a non-empty name.");
      }
      const uniqueNames = new Set(names);
      if (uniqueNames.size !== names.length) {
        throw new Error("Scenario names must be unique.");
      }

      const begin = timeToSeconds(params.startTime);
      const end = timeToSeconds(params.stopTime);

      if (params.insertionRate) {
        store.setInsertionRate(params.insertionRate);
      }

      const mode = params.simulationMode || "hybrid";

      // Create network ZIP
      const networkZipBlob = await createZipFromXml(
        store.netXmlContent,
        "network.net.xml",
      );

      // Prepare form data
      const formData = new FormData();
      formData.append("network_zip", networkZipBlob, "network.zip");
      formData.append("begin_time", begin.toString());
      formData.append("end_time", end.toString());
      formData.append("scenarios", JSON.stringify(scenarios));
      formData.append("simulation_mode", mode);

      // Hybrid mode requires fcdFilterShape (area of interest)
      if (mode === "hybrid") {
        if (!store.fcdFilterShape) {
          throw new Error(
            "Hybrid mode requires an area of interest (fcdFilterShape). Select closed roads (or define an AOI) before simulating, or run in microscopic mode (Compute all FCD).",
          );
        }
        formData.append("fcdFilterShape", JSON.stringify(store.fcdFilterShape));
      }

      // Add routes if they exist
      if (store.routes) {
        const routesZipBlob = await createZipFromXml(
          store.routes,
          "routes.xml",
        );
        formData.append("routes_zip", routesZipBlob, "routes.zip");
      } else if (params.insertionRate) {
        // Only send insertion_rate if no routes are provided
        formData.append("insertion_rate", params.insertionRate.toString());
      }

      loadingStatus.value = "Running simulation...";
      const res = await fetch(import.meta.env.VITE_BACKEND_URL + "/simulate", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const details = await readBackendError(res);
        throw new Error(details);
      }

      const blob = await res.blob();
      const files = await extractFromZip(blob);

      loadingStatus.value = "Parsing results...";
      const metrics: MultiScenarioMetricsReport | null = files["metrics.json"]
        ? JSON.parse(files["metrics.json"])
        : null;

      const rawTripsJsonByScenario: Record<string, string> = {};
      const congestionByScenario: Record<string, CongestionFeatureCollection | null> =
        {};

      for (const [filename, content] of Object.entries(files)) {
        const tripMatch = filename.match(/^fcd_trips_(.+)\.json$/);
        if (tripMatch) {
          const name = tripMatch[1];
          // Store raw JSON (fast) and parse lazily on demand
          rawTripsJsonByScenario[name] = content;
          continue;
        }

        const congMatch = filename.match(/^congestion_(.+)\.geojson$/);
        if (congMatch) {
          const name = congMatch[1];
          try {
            congestionByScenario[name] = JSON.parse(content);
          } catch {
            congestionByScenario[name] = null;
          }
        }
      }

      const best =
        metrics?.metadata?.best_scenario ??
        metrics?.scenarios?.[0]?.name ??
        Object.keys(rawTripsJsonByScenario)[0] ??
        Object.keys(congestionByScenario)[0] ??
        null;

      store.setSimulationResults({
        rawTripsJsonByScenario,
        congestionByScenario,
        metrics,
        activeResultScenarioName: best,
      });

      router.push("/results");
    } catch (e) {
      error.value = String(e);
      loadingStatus.value = "Error";
    } finally {
      loading.value = false;
    }
  }

  // Load secondary data in the background without blocking
  async function loadSecondaryData(base: string) {
    try {
      loadingStatus.value = "Loading analysis data...";

      const metricsRes = await fetch(`${base}/metrics.json`);
      const metrics: MultiScenarioMetricsReport | null = metricsRes.ok
        ? await metricsRes.json()
        : null;
      const netDataRes = await fetch(`${base}/network.geojson`);

      // Use requestIdleCallback for heavy parsing to avoid blocking
      const parseHeavyData = () => {
        return new Promise<void>(async (resolve) => {
          const congestionByScenario: Record<
            string,
            CongestionFeatureCollection | null
          > = {};

          const names = metrics?.scenarios?.map((s) => s.name) ?? [];
          const congs = await Promise.all(
            names.map(async (name) => {
              const r = await fetch(`${base}/congestion_${name}.geojson`);
              return [name, r.ok ? await r.json() : null] as const;
            }),
          );
          for (const [name, gj] of congs) congestionByScenario[name] = gj;
          const geojsonData = netDataRes.ok ? await netDataRes.json() : null;

          store.setSimulationResults({
            metrics,
            congestionByScenario,
          });
          if (geojsonData) {
            const { prepareSumoNetworkGeojson } = await import("@/utils/networkUtils");
            store.setNetworkData(prepareSumoNetworkGeojson(geojsonData));
          }

          loadingStatus.value = "Ready";
          resolve();
        });
      };

      if (window.requestIdleCallback) {
        window.requestIdleCallback(() => parseHeavyData());
      } else {
        setTimeout(() => parseHeavyData(), 0);
      }
    } catch (e) {
      console.warn("Failed to load secondary data:", e);
    }
  }

  async function loadPrecomputedSimulation(simName: string): Promise<void> {
    loading.value = true;
    error.value = "";
    loadingStatus.value = "Checking cache...";
    try {
      // Check cache first
      if (simulationCache.has(simName)) {
        loadingStatus.value = "Loading from cache...";
        const cached = simulationCache.get(simName);
        store.setSimulationResults(cached.results);
        if (cached.netXml) store.setNetworkXml(cached.netXml);
        if (cached.networkData) store.setNetworkData(cached.networkData);

        loadingStatus.value = "Ready";
        loading.value = false;
        return;
      }

      const base = `/simulations/${simName}`;
      loadingStatus.value = "Fetching critical data...";

      const [metricsRes, netXmlRes] = await Promise.all([
        fetch(`${base}/metrics.json`),
        fetch(`${base}/network.net.xml`),
      ]);
      const netXml = netXmlRes.ok ? await netXmlRes.text() : null;
      if (netXml) store.setNetworkXml(netXml);

      if (!metricsRes.ok) {
        throw new Error("Missing metrics.json for precomputed simulation (new multi-scenario format required).");
      }

      const metrics: MultiScenarioMetricsReport = await metricsRes.json();
      const names = metrics.scenarios?.map((s) => s.name) ?? [];

      loadingStatus.value = "Loading trip data...";
      const tripPairs = await Promise.all(
        names.map(async (name) => {
          const r = await fetch(`${base}/fcd_trips_${name}.json`);
          return [name, r.ok ? await r.text() : ""] as const;
        }),
      );

      const rawTripsJsonByScenario: Record<string, string> = {};
      for (const [name, data] of tripPairs) {
        rawTripsJsonByScenario[name] = String(data || "");
      }

      const best =
        metrics.metadata?.best_scenario ??
        metrics.scenarios?.[0]?.name ??
        names[0] ??
        null;

      store.setSimulationResults({
        rawTripsJsonByScenario,
        metrics,
        activeResultScenarioName: best,
      });

      simulationCache.set(simName, {
        results: { rawTripsJsonByScenario, metrics, activeResultScenarioName: best },
        netXml,
      });

      loadSecondaryData(base).then(() => {
        const fullCache = simulationCache.get(simName);
        if (fullCache) {
          fullCache.results = {
            ...fullCache.results,
            metrics: store.metrics,
            congestionByScenario: store.congestionByScenario,
          };
          fullCache.networkData = store.networkData;
        }
      });

      loadingStatus.value = "Rendering...";
      return;
  
    } catch (e) {
      error.value = String(e);
      loadingStatus.value = "Error";
    } finally {
      loading.value = false;
    }
  }

  // Clear cache when needed
  function clearCache(simName?: string) {
    if (simName) {
      simulationCache.delete(simName);
    } else {
      simulationCache.clear();
    }
  }

  const isLoadingAnalysis = computed(() => {
  return loadingStatus.value.includes("analysis") || 
         loadingStatus.value.includes("Parsing") ||
         loadingStatus.value.includes("Loading");
});

  return {
    loading,
    error,
    loadingStatus,
    isLoadingAnalysis,
    runSimulation,
    loadPrecomputedSimulation,
    clearCache,
  };
}
