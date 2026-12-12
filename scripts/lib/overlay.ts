import area from '@turf/area';
import intersect from '@turf/intersect';
import { feature, featureCollection } from '@turf/helpers';
import type { MultiPolygon, Polygon } from 'geojson';
import { geometryBbox, type Bbox } from '../../src/geo/geometry';

export interface AreaFeature {
  id: string;
  name: string;
  geometry: Polygon | MultiPolygon;
}

interface OverlayShare {
  name: string;
  share: number;
}

const overlaps = (a: Bbox, b: Bbox): boolean => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/**
 * For every k.ú., the share of its area covered by each MČ (geodesic areas),
 * sorted by share descending. Shares below `minShare` are dropped.
 */
export function computeOverlay(
  kus: AreaFeature[],
  mcs: AreaFeature[],
  minShare = 0.0005,
): Map<string, OverlayShare[]> {
  const mcBoxes = mcs.map((mc) => ({ mc, bbox: geometryBbox(mc.geometry) }));
  const result = new Map<string, OverlayShare[]>();
  for (const ku of kus) {
    const kuBox = geometryBbox(ku.geometry);
    const kuArea = area(feature(ku.geometry));
    const shares: OverlayShare[] = [];
    for (const { mc, bbox } of mcBoxes) {
      if (!overlaps(kuBox, bbox)) continue;
      const inter = intersect(featureCollection([feature(ku.geometry), feature(mc.geometry)]));
      if (!inter) continue;
      const share = area(inter) / kuArea;
      if (share >= minShare) shares.push({ name: mc.name, share });
    }
    shares.sort((a, b) => b.share - a.share);
    result.set(ku.id, shares);
  }
  return result;
}
