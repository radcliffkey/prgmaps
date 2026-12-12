import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildDataset } from '../src/data/dataset';
import type { KuTopology, Meta } from '../src/data/types';
import { colorDistance, districtAdjacency, MIN_NEIGHBOR_DISTANCE, separation } from '../src/state/colors';
import { compareMcNames, presetPlan } from '../src/state/presets';
import type { Plan } from '../src/state/types';
import reference from './fixtures/ku_mc_overlay_reference.json';

/** Checks the committed output of `npm run build-data`. */
const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(`../public/data/${name}`, import.meta.url), 'utf8')) as T;
const data = buildDataset(read<KuTopology>('ku.topo.json'), read<Meta>('meta.json'), read('mc.geojson'));

/** Smallest OKLab distance between the colours of two neighbouring districts. */
function minNeighborDistance(plan: Plan): number {
  const color = new Map(plan.districts.map((d) => [d.id, d.color]));
  let min = Infinity;
  for (const [id, ns] of districtAdjacency(plan, data)) {
    for (const n of ns) {
      expect(separation(color.get(id)!, color.get(n)!), `${id}–${n} share a hue`).toBeGreaterThan(0);
      min = Math.min(min, colorDistance(color.get(id)!, color.get(n)!));
    }
  }
  return min;
}

describe('built data', () => {
  it('has all 112 k.ú. in code order with the published population total', () => {
    expect(data.kus).toHaveLength(112);
    expect(data.kus.map((k) => k.kod)).toEqual([...data.kus.map((k) => k.kod)].sort());
    expect(data.kus.reduce((s, k) => s + k.pop, 0)).toBe(data.meta.popTotal);
    expect(data.meta.popTotal).toBe(1407084);
  });

  it('agrees with the reference k.ú. × MČ overlay (independent raster computation)', () => {
    expect(reference).toHaveLength(112);
    for (const ref of reference) {
      const ku = data.kus[data.index.get(String(ref.ku_kod))!]!;
      const top = ref.shares[0]!;
      expect(ku.mcMajority, ku.nazev).toBe(top.mc_nazev);
      expect(Math.abs(ku.mcShare - top.share), ku.nazev).toBeLessThan(0.01);
      expect(ku.mcSplit, ku.nazev).toBe(top.share < 0.95);
      expect(ku.pop, ku.nazev).toBe(ref.pop_2025);
    }
    expect(data.kus.filter((k) => k.mcSplit)).toHaveLength(19);
  });

  it('the current-MČ preset yields 57 districts whose neighbours are easy to tell apart', () => {
    const plan = presetPlan('currentMc', data);
    expect(plan.districts).toHaveLength(57);
    expect(Object.keys(plan.assign)).toHaveLength(112);
    expect(plan.districts.slice(0, 3).map((d) => d.name)).toEqual(['Praha 1', 'Praha 2', 'Praha 3']);
    expect(minNeighborDistance(plan)).toBeGreaterThanOrEqual(MIN_NEIGHBOR_DISTANCE);
  });

  it('the one-per-k.ú. preset yields 112 districts whose neighbours are easy to tell apart', () => {
    const plan = presetPlan('onePerKu', data);
    expect(plan.districts).toHaveLength(112);
    expect(minNeighborDistance(plan)).toBeGreaterThanOrEqual(MIN_NEIGHBOR_DISTANCE);
  });

  it('orders MČ names: numbered districts numerically, then the others alphabetically', () => {
    const names = ['Praha-Řeporyje', 'Praha 10', 'Praha-Běchovice', 'Praha 2', 'Praha-Zbraslav', 'Praha 1'];
    expect([...names].sort(compareMcNames)).toEqual(['Praha 1', 'Praha 2', 'Praha 10', 'Praha-Běchovice', 'Praha-Řeporyje', 'Praha-Zbraslav']);
  });

  it('counts the k.ú. split between several MČ', () => {
    expect(data.mcSplitCount).toBe(19);
  });

  it('every k.ú. has a neighbour', () => {
    expect(data.neighbors.every((n) => n.length > 0)).toBe(true);
  });
});
