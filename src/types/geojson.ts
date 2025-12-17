import type { Feature, FeatureCollection, Geometry } from "geojson";

export interface NetworkFeatureProperties {
  id?: string;
  osm_id?: string;
  name?: string;
  element?: "lane" | "junction" | "arrow" | "arrow-stem";
  width?: number;
  allow?: string;
  tunnel?: string;
  laneType?: "private" | "bus" | "tunnel";
  laneId?: string;
  edgeId?: string;
  [key: string]: any;
}

export type NetworkFeature = Feature<Geometry, NetworkFeatureProperties>;
export type NetworkFeatureCollection = FeatureCollection<
  Geometry,
  NetworkFeatureProperties
>;

export interface DeviationProperties {
  edge_id: string;
  location_fr?: string;
  location_nl?: string;
  [key: string]: any;
}

export type DeviationFeature = Feature<Geometry, DeviationProperties>;
export type DeviationFeatureCollection = FeatureCollection<
  Geometry,
  DeviationProperties
>;

export interface CongestionProperties {
  edge_id: string;
  congestion_level?: number;
  [key: string]: any;
}

export type CongestionFeature = Feature<Geometry, CongestionProperties>;
export type CongestionFeatureCollection = FeatureCollection<
  Geometry,
  CongestionProperties
>;
