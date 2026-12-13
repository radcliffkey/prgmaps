import { describe, expect, it } from 'vitest';
import {
  colorDistance,
  colorizeAll,
  districtAdjacency,
  MIN_NEIGHBOR_DISTANCE,
  PALETTE,
  pickColor,
  separation,
} from '../src/state/colors';
import { components } from '../src/state/contiguity';
import { districtNumber, orderedDistricts, planStats } from '../src/state/selectors';
import type { Plan } from '../src/state/types';
import { A, B, C, D, E, F, MINI } from './fixtures/mini';

const plan: Plan = {
  districts: [
    { id: 'd1', name: 'Jedna', color: PALETTE[0]! },
    { id: 'd2', name: 'Dvě', color: PALETTE[0]! },
    { id: 'd3', name: 'Prázdná', color: PALETTE[1]! },
  ],
  assign: { [A]: 'd1', [C]: 'd1', [B]: 'd2', [E]: 'd2' },
};

describe('contiguity', () => {
  it('finds connected components', () => {
    expect(components([0, 2], MINI.neighbors)).toHaveLength(2);
    expect(components([0, 1, 2], MINI.neighbors)).toHaveLength(1);
    expect(components([], MINI.neighbors)).toHaveLength(0);
  });
});

describe('planStats', () => {
  const s = planStats(plan, MINI);

  it('sums populations per district and keeps the totals consistent', () => {
    expect(s.byDistrict.get('d1')).toMatchObject({ pop: 4000, kuCount: 2, parts: 2, codes: [C, A] });
    expect(s.byDistrict.get('d2')).toMatchObject({ pop: 7000, kuCount: 2, parts: 1 });
    expect(s.byDistrict.get('d3')).toMatchObject({ pop: 0, kuCount: 0, parts: 0 });
    expect(s.unassigned).toEqual({ pop: 10000, kuCount: 2, codes: [F, D] });
    expect(s.assignedPop + s.unassigned.pop).toBe(s.popTotal);
    expect(s.popTotal).toBe(21000);
    expect(s.assignedKu).toBe(4);
  });

  it('computes non-empty district aggregates', () => {
    expect(s).toMatchObject({ nonEmptyCount: 2, avgPop: 5500, minPop: 4000, maxPop: 7000 });
    expect(s.assignedShare).toBeCloseTo(11000 / 21000);
    expect(s.byDistrict.get('d2')!.share).toBeCloseTo(7000 / 21000);
  });

  it('is memoised on the plan object, separately per geography', () => {
    expect(planStats(plan, MINI)).toBe(s);
    const other = { ...MINI, kus: MINI.kus.map((k) => ({ ...k, pop: 1 })) };
    expect(planStats(plan, other).popTotal).toBe(6);
  });

  it('orders districts by creation or by population', () => {
    expect(orderedDistricts(plan, s, false).map((d) => d.id)).toEqual(['d1', 'd2', 'd3']);
    expect(orderedDistricts(plan, s, true).map((d) => d.id)).toEqual(['d2', 'd1', 'd3']);
  });

  it('numbers districts by creation order, 0 for unknown ids', () => {
    expect(plan.districts.map((d) => districtNumber(plan, d.id))).toEqual([1, 2, 3]);
    expect(districtNumber(plan, 'nope')).toBe(0);
  });
});

describe('colours', () => {
  it('colorizeAll gives adjacent districts different colours', () => {
    const recoloured = colorizeAll(plan, MINI);
    const color = new Map(recoloured.districts.map((d) => [d.id, d.color]));
    for (const [id, ns] of districtAdjacency(recoloured, MINI)) {
      for (const n of ns) expect(color.get(id)).not.toBe(color.get(n));
    }
  });

  it('pickColor keeps away from the colours of districts around the k.ú.', () => {
    const c = pickColor(plan, MINI, F);
    expect(PALETTE).toContain(c);
    // F touches C (d1) and E (d2), both PALETTE[0].
    expect(colorDistance(c, PALETTE[0]!)).toBeGreaterThanOrEqual(MIN_NEIGHBOR_DISTANCE);
    // PALETTE[7] (#32acdd) is a different hue but only 0.05 from PALETTE[0]: too close.
    expect(c).not.toBe(PALETTE[7]);
  });

  it('colorizeAll keeps neighbours at least MIN_NEIGHBOR_DISTANCE apart and never in one hue', () => {
    const recoloured = colorizeAll(plan, MINI);
    const color = new Map(recoloured.districts.map((d) => [d.id, d.color]));
    for (const [id, ns] of districtAdjacency(recoloured, MINI)) {
      for (const n of ns) expect(separation(color.get(id)!, color.get(n)!)).toBeGreaterThanOrEqual(MIN_NEIGHBOR_DISTANCE);
    }
  });

  it('measures colour distance in OKLab and treats both tiers of a hue as one colour', () => {
    expect(colorDistance('#000000', '#ffffff')).toBeCloseTo(1, 3);
    expect(colorDistance('#67a1eb', '#67A1EB')).toBe(0);
    expect(colorDistance(PALETTE[0]!, PALETTE[12]!)).toBeGreaterThan(0.12);
    expect(separation(PALETTE[0]!, PALETTE[12]!)).toBe(0);
    expect(separation(PALETTE[0]!, PALETTE[1]!)).toBeCloseTo(colorDistance(PALETTE[0]!, PALETTE[1]!));
  });

  it('the palette has 24 distinct hex colours', () => {
    expect(new Set(PALETTE).size).toBe(24);
    for (const c of PALETTE) expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });
});
