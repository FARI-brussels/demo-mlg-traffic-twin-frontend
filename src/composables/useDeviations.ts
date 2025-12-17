import { ref } from "vue";
import { useAppStore } from "@/stores";
import { useFileOperations } from "./useFileOperations";
import type { DeviationFeatureCollection, ClosedRoad } from "@/types";

export function useDeviations() {
  const store = useAppStore();
  const { readBackendError } = useFileOperations();

  const loading = ref(false);
  const error = ref<string>("");
  const deviationsData = ref<DeviationFeatureCollection | null>(null);

  async function getCurrentDeviations(
    closedRoads: ClosedRoad[],
  ): Promise<ClosedRoad[]> {
    loading.value = true;
    error.value = "";

    try {
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/get_current_deviations`);
      if (!res.ok) {
        const details = await readBackendError(res);
        throw new Error(details);
      }

      const gj: DeviationFeatureCollection = await res.json();
      deviationsData.value = gj;

      // Auto-add closed edges that are part of the current network
      const toAdd: ClosedRoad[] = [];

      try {
        if (
          store.networkFeatures &&
          Array.isArray(store.networkFeatures.features) &&
          gj &&
          Array.isArray(gj.features)
        ) {
          // Build a set of edge IDs from the network features
          // Lanes have edgeId property, or we can extract it from lane ID (e.g., "edge_0" -> "edge")
          const netEdgeIds = new Set(
            store.networkFeatures.features
              .map((f) => {
                if (!f || !f.properties) return "";
                // Use edgeId if available (preferred)
                if (f.properties.edgeId) return String(f.properties.edgeId);
                // Fallback: extract edge ID from lane ID by removing _N suffix
                const id = String(f.properties.id || f.properties.osm_id || "");
                return id.replace(/_\d+$/, "");
              })
              .filter((id) => id),
          );

          for (const f of gj.features) {
            const eid =
              f && f.properties ? String(f.properties.edge_id || "") : "";
            if (
              eid &&
              netEdgeIds.has(eid) &&
              !closedRoads.find((x) => x.id === eid)
            ) {
              const label = f.properties.location_fr
                ? `${f.properties.location_fr} (${eid})`
                : eid;
              toAdd.push({ id: eid, label });
            }
          }
        }
      } catch (_) {
        /* ignore */
      }

      return toAdd;
    } catch (e) {
      error.value = String(e);
      return [];
    } finally {
      loading.value = false;
    }
  }

  return {
    loading,
    error,
    deviationsData,
    getCurrentDeviations,
  };
}
