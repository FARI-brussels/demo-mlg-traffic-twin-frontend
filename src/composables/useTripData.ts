import { ref } from "vue";
import type {
  Trip,
  TripsData,
  InterpolatedSample,
  TripPathPoint,
} from "@/types";

export function useTripData() {
  const trips = ref<Trip[]>([]);
  const minTime = ref<number>(0);
  const maxTime = ref<number>(3600);
  const closedEdgesFromTrips = ref<string[]>([]);

  function loadTripsFromData(dataObj: TripsData | null): void {
    if (dataObj && Array.isArray(dataObj.trips)) {
      trips.value = dataObj.trips;
      const metaEdges =
        dataObj.metadata && Array.isArray(dataObj.metadata.closed_edges)
          ? dataObj.metadata.closed_edges
          : [];
      closedEdgesFromTrips.value = metaEdges.map((e) => String(e));
      minTime.value = dataObj.metadata?.begin_time ?? 0;
      maxTime.value = dataObj.metadata?.end_time ?? 3600;
    } else {
      trips.value = [];
      closedEdgesFromTrips.value = [];
      minTime.value = 0;
      maxTime.value = 3600;
    }
    recomputeRanges();
  }

  function recomputeRanges(): void {
    let minT = Infinity;
    let maxT = -Infinity;

    for (const t of trips.value) {
      for (const p of t.path) {
        const ts = p[2];
        if (ts < minT) minT = ts;
        if (ts > maxT) maxT = ts;
      }
    }

    if (!isFinite(minT) || !isFinite(maxT)) {
      minT = 0;
      maxT = 3600;
    }

    minTime.value = minT;
    maxTime.value = maxT;
  }

  function interpolateSample(
    trip: Trip,
    currentTime: number,
  ): InterpolatedSample | null {
    const path = trip.path;
    const n = path.length;

    if (!n) return null;
    if (currentTime < path[0][2] || currentTime > path[n - 1][2]) return null;

    const getPoint = (p: TripPathPoint): InterpolatedSample => ({
      pos: [p[0], p[1]],
      spd_mps: p[3] || 0,
      ratio: p[4] != null ? p[4] : 0,
      angle: p[5] || 0,
    });

    if (currentTime === path[0][2]) return getPoint(path[0]);
    if (currentTime === path[n - 1][2]) return getPoint(path[n - 1]);

    let lo = 0;
    let hi = n - 1;

    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (path[mid][2] <= currentTime) lo = mid;
      else hi = mid;
    }

    const p0 = path[lo];
    const p1 = path[hi];
    const dt = p1[2] - p0[2];
    const f = dt > 0 ? (currentTime - p0[2]) / dt : 0;

    const lon = p0[0] + (p1[0] - p0[0]) * f;
    const lat = p0[1] + (p1[1] - p0[1]) * f;
    const spd_mps = (p0[3] || 0) + ((p1[3] || 0) - (p0[3] || 0)) * f;

    const r0 = p0[4] != null ? p0[4] : null;
    const r1 = p1[4] != null ? p1[4] : null;
    const ratio =
      r0 != null && r1 != null
        ? r0 + (r1 - r0) * f
        : r0 != null
          ? r0
          : r1 != null
            ? r1
            : 0;

    const angle = (p0[5] || 0) + ((p1[5] || 0) - (p0[5] || 0)) * f;

    return { pos: [lon, lat], spd_mps, ratio, angle };
  }

  function clamp(v: number, a: number, b: number): number {
    return Math.max(a, Math.min(b, v));
  }

  function colorFromFraction(frac: number): [number, number, number, number] {
    const t = clamp(frac, 0, 1);
    const stops: [number, number, number][] = [
      [215, 25, 28],
      [255, 255, 191],
      [26, 150, 65],
    ];
    const seg = Math.min(1, Math.floor(t * 2));
    const lt = t * 2 - seg;
    const a = stops[seg];
    const b = stops[seg + 1];
    const r = Math.round(a[0] + (b[0] - a[0]) * lt);
    const g = Math.round(a[1] + (b[1] - a[1]) * lt);
    const bl = Math.round(a[2] + (b[2] - a[2]) * lt);
    return [r, g, bl, 220];
  }

  return {
    trips,
    minTime,
    maxTime,
    closedEdgesFromTrips,
    loadTripsFromData,
    recomputeRanges,
    interpolateSample,
    colorFromFraction,
  };
}
