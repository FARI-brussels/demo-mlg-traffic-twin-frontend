import type { NetworkFeatureCollection } from "./geojson";

export interface NetworkConfig {
  routes?: string[];
  description?: string;
}

export interface NetworkConfigs {
  [networkName: string]: NetworkConfig;
}

export interface SumoNetworkData {
  lanes: NetworkFeatureCollection;
  arrows: NetworkFeatureCollection;
  junctions: NetworkFeatureCollection;
}

export interface ClosedRoad {
  id: string;
  label: string;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface FcdFilterShape {
  centerLon: number;
  centerLat: number;
  radiusKm: number;
}
