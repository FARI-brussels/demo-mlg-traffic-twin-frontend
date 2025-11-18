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

export interface SimulationMetrics {
  [key: string]: any;
}

export interface SimulationResults {
  tripsWith: TripsData | null;
  tripsWout: TripsData | null;
  metrics: SimulationMetrics | null;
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
