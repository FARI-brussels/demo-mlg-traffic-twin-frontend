import { ref } from "vue";
import JSZip from "jszip";
import type { BackendErrorResponse } from "@/types";

export function useFileOperations() {
  const loading = ref(false);
  const error = ref<string>("");

  async function readBackendError(res: Response): Promise<string> {
    try {
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const body: BackendErrorResponse = await res.json();
        const parts: string[] = [];
        if (body.error) parts.push(String(body.error));
        if (body.stderr) parts.push(String(body.stderr));
        if (body.stdout) parts.push(String(body.stdout));
        if (body.error_stack) parts.push(String(body.error_stack));
        if (!parts.length) parts.push(JSON.stringify(body));
        return `Backend ${res.status}:\n` + parts.join("\n");
      } else {
        const text = await res.text();
        return `Backend ${res.status}: ${text}`;
      }
    } catch (_) {
      return `Backend ${res.status}`;
    }
  }

  async function createZipFromXml(
    xmlContent: string,
    filename: string,
  ): Promise<Blob> {
    const zip = new JSZip();
    zip.file(filename, xmlContent);
    return await zip.generateAsync({ type: "blob" });
  }

  async function extractFromZip(
    blob: Blob,
  ): Promise<{ [filename: string]: string }> {
    const zip = await JSZip.loadAsync(blob);
    const files: { [filename: string]: string } = {};

    for (const [filename, fileData] of Object.entries(zip.files)) {
      if (!fileData.dir) {
        files[filename] = await fileData.async("string");
      }
    }

    return files;
  }

  async function readFileAsText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async function createSimulationZip(data: {
    networkData?: any;
    netXmlContent?: string | null;
    tripsByScenario?: Record<string, any>;
    rawTripsJsonByScenario?: Record<string, string>;
    metrics?: any;
    congestionByScenario?: Record<string, any>;
  }): Promise<Blob> {
    const zip = new JSZip();

    // Export network data as combined GeoJSON
    if (data.networkData) {
      const combinedFeatures = {
        type: "FeatureCollection",
        features: [
          ...(data.networkData.lanes?.features || []),
          ...(data.networkData.arrows?.features || []),
          ...(data.networkData.junctions?.features || []),
        ],
      };
      zip.file("network.geojson", JSON.stringify(combinedFeatures, null, 2));
    }
    if (data.netXmlContent) {
      zip.file("network.net.xml", data.netXmlContent);
    }
    // Prefer raw JSON if available (supports lazy parsing without losing download capability)
    if (data.rawTripsJsonByScenario) {
      for (const [name, raw] of Object.entries(data.rawTripsJsonByScenario)) {
        if (!raw) continue;
        zip.file(`fcd_trips_${name}.json`, raw);
      }
    } else if (data.tripsByScenario) {
      for (const [name, trips] of Object.entries(data.tripsByScenario)) {
        if (!trips) continue;
        zip.file(`fcd_trips_${name}.json`, JSON.stringify(trips, null, 2));
      }
    }
    if (data.metrics) {
      zip.file("metrics.json", JSON.stringify(data.metrics, null, 2));
    }
    if (data.congestionByScenario) {
      for (const [name, gj] of Object.entries(data.congestionByScenario)) {
        if (!gj) continue;
        zip.file(`congestion_${name}.geojson`, JSON.stringify(gj, null, 2));
      }
    }

    return await zip.generateAsync({ type: "blob" });
  }

  return {
    loading,
    error,
    readBackendError,
    createZipFromXml,
    extractFromZip,
    readFileAsText,
    downloadBlob,
    createSimulationZip,
  };
}
