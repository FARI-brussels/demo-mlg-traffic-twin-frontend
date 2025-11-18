import type {
  NetworkFeatureCollection,
  CongestionFeatureCollection,
} from "./geojson";
import type { SumoNetworkData, FcdFilterShape } from "./network";
import type { TripsData } from "./trip";
import type { SimulationMetrics } from "./simulation";

export interface AppStore {
  // Network data
  netData: NetworkFeatureCollection | null;
  netXmlContent: string | null;
  sumoNetworkData: SumoNetworkData | null;
  routes: string | null;

  // Simulation results
  tripsWith: TripsData | null;
  tripsWout: TripsData | null;
  metrics: SimulationMetrics | null;
  congestionWith: CongestionFeatureCollection | null;
  congestionWout: CongestionFeatureCollection | null;

  // UI state
  use3D: boolean;
  engine3D: "cesium" | "mapbox";
  scenario: "with" | "without";
  closedEdges: string[];
  insertionRate: number;
  resultViewMode: "visualization" | "analysis";
  fcdFilterShape: FcdFilterShape | null;
}
