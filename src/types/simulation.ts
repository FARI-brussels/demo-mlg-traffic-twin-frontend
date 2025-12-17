import type { CongestionFeatureCollection } from "./geojson";
import type { TripsData } from "./trip";

export interface SimulationParams {
  networkXmlContent: string;
  beginTime: number;
  endTime: number;
  closedEdges: string[];
  insertionRate?: number;
  routes?: string;
  fcdFilterShape?: {
    centerLon: number;
    centerLat: number;
    radiusKm: number;
  };
}

/**
 * Scenario payload expected by the new /simulate API.
 * Sent as JSON string in multipart field named `scenarios`.
 */
export interface SimulationScenarioInput {
  name: string;
  description?: string;
  closed_edges?: string[];
}

export interface MultiScenarioMetricsReport {
  scenarios: Array<{
    name: string;
    description?: string | null;
    closed_edges: string[];
    metrics: Record<string, any>;
    rank: number;
  }>;
  comparisons: Array<{
    is_best: boolean;
    delay_increase_vh: number;
    delay_increase_pct: number;
    travel_time_increase_min: number;
    travel_time_increase_pct: number;
    throughput_change_pct: number;
    co2_increase_kg: number;
    co2_increase_pct: number;
  }>;
  metadata: Record<string, any> & {
    best_scenario?: string;
    num_scenarios?: number;
    simulation_mode?: string;
  };
}

export interface SimulationResults {
  tripsWith: TripsData | null;
  tripsWout: TripsData | null;
  metrics: MultiScenarioMetricsReport | null;
  congestionWith: CongestionFeatureCollection | null;
  congestionWout: CongestionFeatureCollection | null;
}

export interface BackendErrorResponse {
  error?: string;
  stderr?: string;
  stdout?: string;
  error_stack?: string;
  [key: string]: any;
}
