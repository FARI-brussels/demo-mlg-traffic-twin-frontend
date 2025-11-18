// Trip path point: [longitude, latitude, timestamp, speed_mps, ratio, angle]
export type TripPathPoint = [number, number, number, number?, number?, number?];

export interface Trip {
  id: string;
  path: TripPathPoint[];
}

export interface TripMetadata {
  closed_edges?: string[];
  insertion_rate?: number;
  begin_time?: number;
  end_time?: number;
}

export interface TripsData {
  trips: Trip[];
  metadata?: TripMetadata;
}

export interface InterpolatedSample {
  pos: [number, number];
  spd_mps: number;
  ratio: number;
  angle: number;
}

export interface VehiclePosition {
  position: [number, number, number];
  angle: number;
  id: string;
}
