import type { MultiPolygon, Polygon } from 'geojson';
import type { KuProps } from '../../src/data/types';
import { geometryBbox, pointInGeometry, polygonsOf, type Bbox, type LngLat } from '../../src/geo/geometry';
import { components } from '../../src/state/contiguity';
import { KU_CODE_RE } from '../../src/state/types';

export type KuCheck = Pick<KuProps, 'kod' | 'nazev' | 'pop' | 'mcMajority' | 'mcShare'> & {
  geometry: Polygon | MultiPolygon;
  label: LngLat;
};

interface ValidationInput {
  kus: KuCheck[];
  /** Adjacency by index into `kus`. */
  neighbors: number[][];
  expectedCount: number;
  expectedPopTotal: number;
  bbox: Bbox;
}

/** Checks the generated dataset; returns human-readable problems, empty when valid. */
export function validateDataset(input: ValidationInput): string[] {
  const { kus, neighbors, expectedCount, expectedPopTotal, bbox } = input;
  const errors: string[] = [];

  if (kus.length !== expectedCount) errors.push(`expected ${expectedCount} k.ú., got ${kus.length}`);

  const codes = new Set<string>();
  const names = new Set<string>();
  let popSum = 0;
  kus.forEach((ku, i) => {
    const tag = `k.ú. ${ku.kod} ${ku.nazev}`;
    if (!KU_CODE_RE.test(ku.kod)) errors.push(`${tag}: code is not 6 digits`);
    if (codes.has(ku.kod)) errors.push(`${tag}: duplicate code`);
    codes.add(ku.kod);
    if (!ku.nazev.trim()) errors.push(`${tag}: empty name`);
    if (names.has(ku.nazev)) errors.push(`${tag}: duplicate name`);
    names.add(ku.nazev);
    if (i > 0 && kus[i - 1]!.kod >= ku.kod) errors.push(`${tag}: not sorted by code`);
    if (!Number.isInteger(ku.pop) || ku.pop < 0) errors.push(`${tag}: population ${ku.pop} is not a non-negative integer`);
    popSum += ku.pop;
    if (!ku.mcMajority.trim()) errors.push(`${tag}: no majority MČ`);
    if (!(ku.mcShare > 0 && ku.mcShare <= 1)) errors.push(`${tag}: majority MČ share ${ku.mcShare} is not in (0, 1]`);

    const b = geometryBbox(ku.geometry);
    if (!(b[0] >= bbox[0] && b[1] >= bbox[1] && b[2] <= bbox[2] && b[3] <= bbox[3])) {
      errors.push(`${tag}: geometry outside the Prague bounding box`);
    }
    if (polygonsOf(ku.geometry).some((poly) => poly.some((ring) => ring.length < 4))) errors.push(`${tag}: degenerate ring`);
    if (!pointInGeometry(ku.label, ku.geometry)) errors.push(`${tag}: label point outside the polygon`);
    if ((neighbors[i]?.length ?? 0) === 0) errors.push(`${tag}: has no neighbour`);
  });

  if (popSum !== expectedPopTotal) errors.push(`population sum ${popSum} != expected ${expectedPopTotal}`);

  const comps = components(kus.keys(), neighbors);
  if (kus.length > 0 && comps.length !== 1) errors.push(`adjacency graph has ${comps.length} components, expected 1`);

  return errors;
}
