import type { NetworkFeatureCollection } from "./geojson";

export interface NetworkConfig {
  routes?: string[];
  description?: string;
}

export interface NetworkConfigs {
  [networkName: string]: NetworkConfig;
}

// Display properties from backend metadata
export interface DisplayProperties {
  lane: {
    defaultFillColor: [number, number, number, number];
    busFillColor: [number, number, number, number];
    tunnelFillColor: [number, number, number, number];
    closedFillColor: [number, number, number, number];
    selectedFillColor: [number, number, number, number];
    defaultLineColor: [number, number, number, number];
    hoveredLineColor: [number, number, number, number];
  };
  junction: {
    fillColor: [number, number, number, number];
  };
  arrow: {
    fillColor: [number, number, number, number];
  };
  "arrow-stem": {
    lineColor: [number, number, number, number];
  };
}

export interface SumoNetworkData {
  lanes: NetworkFeatureCollection;
  arrows: NetworkFeatureCollection;
  junctions: NetworkFeatureCollection;
  displayProperties?: DisplayProperties;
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
