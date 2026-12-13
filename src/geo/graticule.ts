import type { FeatureCollection, LineString } from 'geojson';
import type { Bbox } from './geometry';

/** Angle in whole arc-minutes as on a map sheet: 50°05′. Only for non-negative angles (Prague). */
export function formatDegMin(totalMinutes: number): string {
  const deg = Math.floor(totalMinutes / 60);
  return `${deg}°${String(totalMinutes - deg * 60).padStart(2, '0')}′`;
}

export interface GraticuleTick {
  /** Position in degrees. */
  deg: number;
  /** Its label, e.g. 14°25′. */
  text: string;
}

/**
 * The multiples of `step` arc-minutes within [lo, hi] degrees. Counted in whole minutes, so
 * the positions are exact and do not drift with repeated float additions.
 */
export function graticuleTicks(lo: number, hi: number, step = 5): GraticuleTick[] {
  const out: GraticuleTick[] = [];
  for (let m = Math.ceil((lo * 60) / step) * step; m <= hi * 60 + 1e-9; m += step) out.push({ deg: m / 60, text: formatDegMin(m) });
  return out;
}

/** Meridians and parallels every `step` arc-minutes across `extent`. */
export function graticuleLines(extent: Bbox, step = 5): FeatureCollection<LineString> {
  const [w, s, e, n] = extent;
  const line = (coordinates: [number, number][]) => ({
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates },
  });
  return {
    type: 'FeatureCollection',
    features: [
      ...graticuleTicks(w, e, step).map((t) => line([[t.deg, s], [t.deg, n]])),
      ...graticuleTicks(s, n, step).map((t) => line([[w, t.deg], [e, t.deg]])),
    ],
  };
}
