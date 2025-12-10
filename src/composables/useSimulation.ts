import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { useAppStore } from "@/stores";
import { useFileOperations } from "./useFileOperations";
import type {
  TripsData,
  SimulationMetrics,
  CongestionFeatureCollection,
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
    closedEdges: string[];
    insertionRate?: number;
    computeAllFcd: boolean;
  }): Promise<void> {
    loading.value = true;
    error.value = "";

    try {
      if (!store.netXmlContent) {
        throw new Error(
          "No network loaded. Please select or upload a network first.",
        );
      }

      const begin = timeToSeconds(params.startTime);
      const end = timeToSeconds(params.stopTime);

      // Persist selections for results view
      store.setClosedEdges(params.closedEdges);
      if (params.insertionRate) {
        store.setInsertionRate(params.insertionRate);
      }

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
      formData.append("closed_edges", JSON.stringify(params.closedEdges));

      // Add filter shape if computeAllFcd is false and filter shape exists
      if (!params.computeAllFcd && store.fcdFilterShape) {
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

      const res = await fetch("http://localhost:8000/simulate", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const details = await readBackendError(res);
        throw new Error(details);
      }

      const blob = await res.blob();
      const files = await extractFromZip(blob);

      // Parse results
      const tripsWith: TripsData | null = files["fcd_trips_with.json"]
        ? JSON.parse(files["fcd_trips_with.json"])
        : null;
      const tripsWout: TripsData | null = files["fcd_trips_without.json"]
        ? JSON.parse(files["fcd_trips_without.json"])
        : null;
      const metrics: SimulationMetrics | null = files["metrics.json"]
        ? JSON.parse(files["metrics.json"])
        : null;
      const congestionWith: CongestionFeatureCollection | null = files[
        "congestion_with.geojson"
      ]
        ? JSON.parse(files["congestion_with.geojson"])
        : null;
      const congestionWout: CongestionFeatureCollection | null = files[
        "congestion_without.geojson"
      ]
        ? JSON.parse(files["congestion_without.geojson"])
        : null;

      store.setSimulationResults({
        tripsWith,
        tripsWout,
        metrics,
        congestionWith,
        congestionWout,
      });

      router.push("/results");
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
    }
  }

  // Load secondary data in the background without blocking
  async function loadSecondaryData(base: string) {
    try {
      loadingStatus.value = "Loading analysis data...";

      const [
        metricsRes,
        congestionWithRes,
        congestionWoutRes,
        netDataRes,
        netNetworkDataRes,
      ] = await Promise.all([
        fetch(`${base}/metrics.json`),
        fetch(`${base}/congestion_with.geojson`),
        fetch(`${base}/congestion_without.geojson`),
        fetch(`${base}/network.geojson`),
        fetch(`${base}/network_lanes.json`),
      ]);

      const metrics = metricsRes.ok ? await metricsRes.json() : null;

      // Use requestIdleCallback for heavy parsing to avoid blocking
      const parseHeavyData = () => {
        return new Promise<void>(async (resolve) => {
          const congestionWith = congestionWithRes.ok
            ? await congestionWithRes.json()
            : null;
          const congestionWout = congestionWoutRes.ok
            ? await congestionWoutRes.json()
            : null;
          const netData = netDataRes.ok ? await netDataRes.json() : null;
          const netNetworkData = netNetworkDataRes.ok
            ? await netNetworkDataRes.json()
            : null;

          store.setSimulationResults({
            metrics,
            congestionWith,
            congestionWout,
          });
          if (netData) store.setNetworkData(netData);
          if (netNetworkData) store.setSumoNetworkData(netNetworkData);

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
        if (cached.netData) store.setNetworkData(cached.netData);
        if (cached.netNetworkData)
          store.setSumoNetworkData(cached.netNetworkData);

        loadingStatus.value = "Ready";
        loading.value = false;
        return;
      }

      const base = `/simulations/${simName}`;
      loadingStatus.value = "Fetching critical data...";

      // Load critical data first (trips and network XML)
      const [tripsWithRes, tripsWoutRes, netXmlRes] = await Promise.all([
        fetch(`${base}/fcd_trips_with.json`),
        fetch(`${base}/fcd_trips_without.json`),
        fetch(`${base}/network.net.xml`),
      ]);

      if (!tripsWithRes.ok || !tripsWoutRes.ok) {
        throw new Error("Failed to load simulation files");
      }

      loadingStatus.value = "Parsing trip data...";
      // Parse critical data
      const [tripsWith, tripsWout, netXml] = await Promise.all([
        tripsWithRes.json(),
        tripsWoutRes.json(),
        netXmlRes.ok ? netXmlRes.text() : null,
      ]);
      // Set critical data immediately so UI can start rendering
      store.setSimulationResults({ tripsWith, tripsWout });
      if (netXml) store.setNetworkXml(netXml);

      // Extract metadata
      try {
        const meta = tripsWith?.metadata;
        if (meta) {
          if (Array.isArray(meta.closed_edges)) {
            store.setClosedEdges(meta.closed_edges);
          }
          if (typeof meta.insertion_rate === "number") {
            store.setInsertionRate(meta.insertion_rate);
          }
        }
      } catch (_) {
        console.error("Failed to extract metadata:", _);
      }

      // Cache the critical data
      simulationCache.set(simName, {
        results: { tripsWith, tripsWout },
        netXml,
      });
      loading.value = false;

      console.log({loading: loading.value})
      // Load secondary data in background without blocking
      loadSecondaryData(base).then(() => {
        // Update cache with full data
        const fullCache = simulationCache.get(simName);
        if (fullCache) {
          fullCache.results = {
            ...fullCache.results,
            metrics: store.metrics,
            congestionWith: store.congestionWith,
            congestionWout: store.congestionWout,
          };
          fullCache.netData = store.netData;
          fullCache.netNetworkData = store.sumoNetworkData;
        }
      });

      loadingStatus.value = "Rendering...";
  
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
