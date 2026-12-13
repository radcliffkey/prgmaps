import { components } from './contiguity';
import type { District, DistrictId, Geo, KuCode, Plan } from './types';

export interface DistrictStats {
  pop: number;
  kuCount: number;
  /** Share of the Prague population, 0–1. */
  share: number;
  /** Number of disconnected parts (0 when empty). */
  parts: number;
  /** Member k.ú., by population descending. */
  codes: KuCode[];
}

export interface PlanStats {
  byDistrict: ReadonlyMap<DistrictId, DistrictStats>;
  unassigned: { pop: number; kuCount: number; codes: KuCode[] };
  assignedPop: number;
  /** assignedPop / popTotal, 0–1. */
  assignedShare: number;
  assignedKu: number;
  popTotal: number;
  /** Districts with at least one k.ú. */
  nonEmptyCount: number;
  /** Over non-empty districts; 0 when there are none. */
  avgPop: number;
  minPop: number;
  maxPop: number;
}

const cache = new WeakMap<Geo, WeakMap<Plan, PlanStats>>();

export function planStats(plan: Plan, geo: Geo): PlanStats {
  let byPlan = cache.get(geo);
  if (!byPlan) cache.set(geo, (byPlan = new WeakMap()));
  const hit = byPlan.get(plan);
  if (hit) return hit;

  const members = new Map<DistrictId, number[]>(plan.districts.map((d) => [d.id, []]));
  const unassigned: number[] = [];
  geo.kus.forEach((ku, i) => {
    const owner = plan.assign[ku.kod];
    const list = owner === undefined ? undefined : members.get(owner);
    (list ?? unassigned).push(i);
  });

  const popOf = (idx: number[]): number => idx.reduce((s, i) => s + geo.kus[i]!.pop, 0);
  const codesOf = (idx: number[]): KuCode[] =>
    [...idx].sort((a, b) => geo.kus[b]!.pop - geo.kus[a]!.pop).map((i) => geo.kus[i]!.kod);
  const popTotal = geo.kus.reduce((s, k) => s + k.pop, 0);

  const byDistrict = new Map<DistrictId, DistrictStats>();
  for (const [id, idx] of members) {
    const pop = popOf(idx);
    byDistrict.set(id, {
      pop,
      kuCount: idx.length,
      share: popTotal > 0 ? pop / popTotal : 0,
      parts: components(idx, geo.neighbors).length,
      codes: codesOf(idx),
    });
  }
  const nonEmpty = [...byDistrict.values()].filter((s) => s.kuCount > 0).map((s) => s.pop);
  const unassignedPop = popOf(unassigned);
  const stats: PlanStats = {
    byDistrict,
    unassigned: { pop: unassignedPop, kuCount: unassigned.length, codes: codesOf(unassigned) },
    assignedPop: popTotal - unassignedPop,
    assignedShare: popTotal > 0 ? (popTotal - unassignedPop) / popTotal : 0,
    assignedKu: geo.kus.length - unassigned.length,
    popTotal,
    nonEmptyCount: nonEmpty.length,
    avgPop: nonEmpty.length > 0 ? Math.round(nonEmpty.reduce((a, b) => a + b, 0) / nonEmpty.length) : 0,
    minPop: nonEmpty.length > 0 ? Math.min(...nonEmpty) : 0,
    maxPop: nonEmpty.length > 0 ? Math.max(...nonEmpty) : 0,
  };
  byPlan.set(plan, stats);
  return stats;
}

/** Districts in the order the list shows them: by creation, or by population (largest first). */
export function orderedDistricts(plan: Plan, stats: PlanStats, byPop: boolean): District[] {
  const districts = [...plan.districts];
  if (byPop) districts.sort((a, b) => (stats.byDistrict.get(b.id)?.pop ?? 0) - (stats.byDistrict.get(a.id)?.pop ?? 0));
  return districts;
}

/** The number a district is shown under: its 1-based position in creation order, 0 when unknown. */
export function districtNumber(plan: Plan, id: DistrictId): number {
  return plan.districts.findIndex((d) => d.id === id) + 1;
}
