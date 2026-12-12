import type { KuProps } from '../../src/data/types';
import type { Geo } from '../../src/state/types';

/**
 * A 3×2 grid of k.ú. with 4-neighbourhood:
 *   A B C
 *   D E F
 */
const NAMES = ['Alfa', 'Beta', 'Gama', 'Delta', 'Epsilon', 'Fí'];
const POPS = [1000, 2000, 3000, 4000, 5000, 6000];

export const KU: KuProps[] = NAMES.map((nazev, i) => ({
  kod: String(100001 + i),
  nazev,
  pop: POPS[i]!,
  mcMajority: i < 3 ? 'Praha 1' : 'Praha-Sever',
  mcShare: 1,
  mcSplit: false,
  lx: 14.4 + (i % 3) * 0.01 + 0.005,
  ly: 50.0 + Math.floor(i / 3) * 0.01 + 0.005,
}));

export const [A, B, C, D, E, F] = KU.map((k) => k.kod) as [string, string, string, string, string, string];

export const MINI: Geo = {
  kus: KU,
  index: new Map(KU.map((k, i) => [k.kod, i])),
  neighbors: [
    [1, 3],
    [0, 2, 4],
    [1, 5],
    [0, 4],
    [1, 3, 5],
    [2, 4],
  ],
};

/** Square polygon of grid cell i (lon/lat). */
export function cell(i: number): { type: 'Polygon'; coordinates: [number, number][][] } {
  const x = 14.4 + (i % 3) * 0.01;
  const y = 50.0 + Math.floor(i / 3) * 0.01;
  return {
    type: 'Polygon',
    coordinates: [[[x, y], [x + 0.01, y], [x + 0.01, y + 0.01], [x, y + 0.01], [x, y]]],
  };
}
