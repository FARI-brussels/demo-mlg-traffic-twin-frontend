import { ref } from "vue";
import { useAppStore } from "@/stores";
import { useFileOperations } from "./useFileOperations";
import { prepareSumoNetworkGeojson } from "@/utils/networkUtils";
import type { NetworkConfigs, NetworkFeatureCollection } from "@/types";

const loading = ref(false);
const error = ref<string>("");
const networkConfigs = ref<NetworkConfigs>({});
const availableNetworks = ref<string[]>([]);
const selectedNetwork = ref<string>("");
const availableRoutes = ref<string[]>([]);
const selectedRoute = ref<string>("");

export function useNetworkLoader() {
  const store = useAppStore();
  const { readBackendError, createZipFromXml, extractFromZip, readFileAsText } =
    useFileOperations();

  async function loadAvailableNetworks(): Promise<void> {
    try {
      const res = await fetch("/configs.json");

      if (res.ok) {
        const data = await res.json();

        networkConfigs.value = data;
        availableNetworks.value = Object.keys(data);
      }
    } catch (e) {
      console.error("Failed to load network configs:", e);
    }
  }

  async function loadSelectedNetwork(): Promise<void> {
    if (!selectedNetwork.value) return;

    loading.value = true;
    error.value = "";

    try {
      const folder = selectedNetwork.value;
      const [netDataRes, sumoDataRes, netXmlRes] = await Promise.all([
        fetch(`/networks/${folder}/network.geojson`),
        fetch(`/networks/${folder}/network_lanes.json`),
        fetch(`/networks/${folder}/network.net.xml`),
      ]);

      if (!netDataRes.ok || !sumoDataRes.ok || !netXmlRes.ok) {
        throw new Error("Failed to load network files");
      }

      const netData = await netDataRes.json();
      const sumoData = await sumoDataRes.json();
      const netXml = await netXmlRes.text();

      store.setNetworkData(netData);
      store.setSumoNetworkData(sumoData);
      store.setNetworkXml(netXml);

      // Update available routes for this network
      const config = networkConfigs.value[folder];

      availableRoutes.value = config?.routes || [];
      selectedRoute.value = "";
      store.setRoutes(null);
    } catch (e) {
      error.value = `Failed to load network: ${(e as Error).message}`;
    } finally {
      loading.value = false;
    }
  }

  async function handleNetworkUpload(file: File): Promise<void> {
    loading.value = true;
    error.value = "";

    try {
      const content = await readFileAsText(file);
      const zipBlob = await createZipFromXml(content, "network.net.xml");

      const formData = new FormData();
      formData.append("network_zip", zipBlob, "network.zip");

      const res = await fetch(
        "http://localhost:8000/generate_network_geojson",
        {
          method: "POST",
          body: formData,
        },
      );

      if (!res.ok) {
        const details = await readBackendError(res);
        throw new Error(details);
      }

      const blob = await res.blob();
      const files = await extractFromZip(blob);

      if (!files["network.geojson"] || !files["network.net.xml"]) {
        throw new Error("Missing required files in response ZIP");
      }

      const geojsonData: NetworkFeatureCollection = JSON.parse(
        files["network.geojson"],
      );

      store.setNetworkData(geojsonData);
      store.setSumoNetworkData(prepareSumoNetworkGeojson(geojsonData));
      store.setNetworkXml(files["network.net.xml"]);

      // Clear routes when uploading a new network
      availableRoutes.value = [];
      selectedRoute.value = "";
      store.setRoutes(null);
    } catch (e) {
      error.value = `Upload failed: ${(e as Error).message}`;
    } finally {
      loading.value = false;
    }
  }

  async function generateNetworkFromBoundingBox(
    bbox: [number, number, number, number],
  ): Promise<void> {
    loading.value = true;
    error.value = "";
    try {
      const res = await fetch(
        "http://localhost:8000/generate_network_from_bounding_box",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bbox }),
        },
      );

      if (!res.ok) {
        const details = await readBackendError(res);
        throw new Error(details);
      }

      const blob = await res.blob();
      const files = await extractFromZip(blob);

      if (!files["network.geojson"] || !files["network.net.xml"]) {
        throw new Error("Missing required files in response ZIP");
      }

      const geojsonData: NetworkFeatureCollection = JSON.parse(
        files["network.geojson"],
      );

      store.setNetworkData(geojsonData);
      store.setSumoNetworkData(prepareSumoNetworkGeojson(geojsonData));
      store.setNetworkXml(files["network.net.xml"]);

      // Clear routes when generating a new network
      availableRoutes.value = [];
      selectedRoute.value = "";
      store.setRoutes(null);
    } catch (e) {
      error.value = `Failed to generate network: ${(e as Error).message}`;
    } finally {
      loading.value = false;
    }
  }

  async function loadSelectedRoute(): Promise<void> {
    if (!selectedRoute.value) {
      store.setRoutes(null);
      return;
    }

    loading.value = true;
    error.value = "";

    try {
      const routePath = `/routes/${selectedRoute.value}`;
      const res = await fetch(routePath);

      if (!res.ok) {
        throw new Error("Failed to load route file");
      }

      const routes = await res.text();
      store.setRoutes(routes);
    } catch (e) {
      error.value = `Failed to load route: ${(e as Error).message}`;
      selectedRoute.value = "";
      store.setRoutes(null);
    } finally {
      loading.value = false;
    }
  }

  async function handleRouteUpload(file: File): Promise<void> {
    loading.value = true;
    error.value = "";

    try {
      const content = await readFileAsText(file);
      store.setRoutes(content);
      selectedRoute.value = ""; // Clear dropdown selection when uploading custom
    } catch (e) {
      error.value = `Failed to upload route: ${(e as Error).message}`;
    } finally {
      loading.value = false;
    }
  }

  return {
    loading,
    error,
    networkConfigs,
    availableNetworks,
    selectedNetwork,
    availableRoutes,
    selectedRoute,
    loadAvailableNetworks,
    loadSelectedNetwork,
    handleNetworkUpload,
    generateNetworkFromBoundingBox,
    loadSelectedRoute,
    handleRouteUpload,
  };
}
