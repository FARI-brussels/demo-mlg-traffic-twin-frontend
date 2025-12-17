import type {
  NetworkFeatureCollection,
  CongestionFeatureCollection,
} from "./geojson";
import type { SumoNetworkData, FcdFilterShape } from "./network";
import type { SimulationScenarioInput, MultiScenarioMetricsReport } from "./simulation";

export interface AppStore {
  // Network data (split into lanes, arrows, junctions)
  networkData: SumoNetworkData | null;
  // Computed flat feature collection for bounds/lookups
  networkFeatures: NetworkFeatureCollection | null;
  netXmlContent: string | null;
  routes: string | null;

  // Simulation results
  rawTripsJsonByScenario: Record<string, string>;
  congestionByScenario: Record<string, CongestionFeatureCollection | null>;
  metrics: MultiScenarioMetricsReport | null;
  activeResultScenarioName: string | null;

  // UI state
  use3D: boolean;
  engine3D: "mapbox" | "deck";
  closedRoadScenarios: SimulationScenarioInput[];
  activeClosedRoadScenarioName: string | null;
  insertionRate: number;
  resultViewMode: "visualization" | "analysis";
  fcdFilterShape: FcdFilterShape | null;
}
