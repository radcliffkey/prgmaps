import polylabel from 'polylabel';
import type { MultiPolygon, Polygon, Position } from 'geojson';

export type LngLat = [number, number];
/** [minLon, minLat, maxLon, maxLat] */
export type Bbox = [number, number, number, number];
type Ring = Position[];

/** Prague latitude; used to make lon/lat distances roughly isotropic. */
const COS_LAT = Math.cos((50.08 * Math.PI) / 180);

/** The polygons of a geometry, each as its rings (outer ring first). */
export function polygonsOf(geom: Polygon | MultiPolygon): Ring[][] {
  return geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
}

function ringArea(ring: Ring): number {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j]!;
    const b = ring[i]!;
    sum += (a[0]! * COS_LAT) * b[1]! - (b[0]! * COS_LAT) * a[1]!;
  }
  return Math.abs(sum) / 2;
}

/** Area of a polygon (outer ring minus holes) in scaled square degrees; only for comparisons. */
function polygonArea(rings: Ring[]): number {
  return rings.reduce((acc, ring, i) => acc + (i === 0 ? 1 : -1) * ringArea(ring), 0);
}

/**
 * The visual centre of the largest polygon part: polylabel's pole of inaccessibility,
 * computed in a locally isotropic projection so labels sit where the shape is widest.
 */
export function labelPoint(geom: Polygon | MultiPolygon): LngLat {
  const parts = polygonsOf(geom);
  let best = parts[0];
  let bestArea = -1;
  for (const p of parts) {
    const a = polygonArea(p);
    if (a > bestArea) {
      bestArea = a;
      best = p;
    }
  }
  if (!best) throw new Error('labelPoint: empty geometry');
  const projected = best.map((ring) => ring.map((pt): [number, number] => [pt[0]! * COS_LAT, pt[1]!]));
  const [x, y] = polylabel(projected, 0.00002);
  return [x / COS_LAT, y];
}

function inRing(pt: LngLat, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]![0]!;
    const yi = ring[i]![1]!;
    const xj = ring[j]![0]!;
    const yj = ring[j]![1]!;
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Even-odd point-in-polygon test that respects holes. */
export function pointInGeometry(pt: LngLat, geom: Polygon | MultiPolygon): boolean {
  return polygonsOf(geom).some(
    (rings) => rings.length > 0 && inRing(pt, rings[0]!) && !rings.slice(1).some((hole) => inRing(pt, hole)),
  );
}

export function geometryBbox(geom: Polygon | MultiPolygon): Bbox {
  const b: Bbox = [Infinity, Infinity, -Infinity, -Infinity];
  for (const rings of polygonsOf(geom)) {
    for (const ring of rings) {
      for (const p of ring) {
        b[0] = Math.min(b[0], p[0]!);
        b[1] = Math.min(b[1], p[1]!);
        b[2] = Math.max(b[2], p[0]!);
        b[3] = Math.max(b[3], p[1]!);
      }
    }
  }
  return b;
}
