import { isHexColor, pickColor } from './colors';
import type { AppState, District, DistrictId, Geo, KuCode, Plan } from './types';

export type PlanAction =
  | { type: 'createDistrict'; name?: string; color?: string; firstKu?: KuCode }
  | { type: 'renameDistrict'; id: DistrictId; name: string }
  | { type: 'recolorDistrict'; id: DistrictId; color: string }
  | { type: 'deleteDistrict'; id: DistrictId }
  | { type: 'setActive'; id: DistrictId | null }
  /** Map click: add to / remove from the active district, or activate / start one. */
  | { type: 'toggleKu'; kod: KuCode }
  /** Brush stroke: assign to the active district (starting one if none is active). */
  | { type: 'paintKu'; kod: KuCode }
  | { type: 'unassignKu'; kod: KuCode }
  /** Activate the district owning the k.ú. (deactivate when unassigned). */
  | { type: 'activateKuDistrict'; kod: KuCode }
  /** Replaces the whole plan (preset, import, share link, restore); `activeId` defaults to none. */
  | { type: 'replacePlan'; plan: Plan; activeId?: DistrictId | null };

export const MAX_NAME_LENGTH = 60;

/** Collapses whitespace and cuts the name to MAX_NAME_LENGTH code points (never inside a surrogate pair). */
export function normalizeName(name: string): string {
  return Array.from(name.replace(/\s+/g, ' ').trim()).slice(0, MAX_NAME_LENGTH).join('').trim();
}

/** The district with number `n` (1-based), as created by presets and decoders. */
export const makeDistrict = (n: number, name: string, color: string): District => ({ id: `d${n}`, name, color });

/** Number for the next district id d<N>: one more than the largest in use. */
function nextDistrictNumber(plan: Plan): number {
  return plan.districts.reduce((m, d) => Math.max(m, Number(/^d(\d+)$/.exec(d.id)?.[1] ?? 0)), 0) + 1;
}

/** "Nová část N" with the smallest N not used yet. */
function defaultName(plan: Plan): string {
  const names = new Set(plan.districts.map((d) => d.name));
  for (let n = plan.districts.length + 1; ; n++) {
    const name = `Nová část ${n}`;
    if (!names.has(name)) return name;
  }
}

function assignKu(plan: Plan, kod: KuCode, id: DistrictId): Plan {
  if (plan.assign[kod] === id) return plan;
  return { ...plan, assign: { ...plan.assign, [kod]: id } };
}

function unassignKu(plan: Plan, kod: KuCode): Plan {
  if (plan.assign[kod] === undefined) return plan;
  const { [kod]: _removed, ...rest } = plan.assign;
  return { ...plan, assign: rest };
}

function updateDistrict(state: AppState, id: DistrictId, patch: Partial<District>): AppState {
  const { plan } = state;
  const d = plan.districts.find((x) => x.id === id);
  if (!d || Object.entries(patch).every(([k, v]) => d[k as keyof District] === v)) return state;
  return { ...state, plan: { ...plan, districts: plan.districts.map((x) => (x.id === id ? { ...x, ...patch } : x)) } };
}

function createDistrict(state: AppState, geo: Geo, opts: { name?: string; color?: string; firstKu?: KuCode }): AppState {
  const { plan } = state;
  const firstKu = opts.firstKu !== undefined && geo.index.has(opts.firstKu) ? opts.firstKu : undefined;
  const kuName = firstKu === undefined ? undefined : geo.kus[geo.index.get(firstKu)!]!.nazev;
  const district = makeDistrict(
    nextDistrictNumber(plan),
    normalizeName(opts.name ?? '') || kuName || defaultName(plan),
    opts.color ?? pickColor(plan, geo, firstKu),
  );
  let next: Plan = { ...plan, districts: [...plan.districts, district] };
  if (firstKu !== undefined) next = assignKu(next, firstKu, district.id);
  return { plan: next, activeId: district.id };
}

export function planReducer(state: AppState, action: PlanAction, geo: Geo): AppState {
  const { plan, activeId } = state;
  switch (action.type) {
    case 'createDistrict':
      return createDistrict(state, geo, action);
    case 'renameDistrict': {
      const name = normalizeName(action.name);
      return name ? updateDistrict(state, action.id, { name }) : state;
    }
    case 'recolorDistrict':
      return isHexColor(action.color)
        ? updateDistrict(state, action.id, { color: action.color.toLowerCase() })
        : state;
    case 'deleteDistrict': {
      if (!plan.districts.some((d) => d.id === action.id)) return state;
      const assign = Object.fromEntries(Object.entries(plan.assign).filter(([, id]) => id !== action.id));
      return {
        plan: { districts: plan.districts.filter((d) => d.id !== action.id), assign },
        activeId: activeId === action.id ? null : activeId,
      };
    }
    case 'setActive':
      if (action.id === activeId) return state;
      if (action.id !== null && !plan.districts.some((d) => d.id === action.id)) return state;
      return { ...state, activeId: action.id };
    case 'toggleKu': {
      if (!geo.index.has(action.kod)) return state;
      const owner = plan.assign[action.kod];
      if (activeId !== null) {
        return {
          ...state,
          plan: owner === activeId ? unassignKu(plan, action.kod) : assignKu(plan, action.kod, activeId),
        };
      }
      if (owner !== undefined) return { ...state, activeId: owner };
      return createDistrict(state, geo, { firstKu: action.kod });
    }
    case 'paintKu': {
      if (!geo.index.has(action.kod)) return state;
      if (activeId === null) return createDistrict(state, geo, { firstKu: action.kod });
      const next = assignKu(plan, action.kod, activeId);
      return next === plan ? state : { ...state, plan: next };
    }
    case 'unassignKu': {
      if (!geo.index.has(action.kod)) return state;
      const next = unassignKu(plan, action.kod);
      return next === plan ? state : { ...state, plan: next };
    }
    case 'activateKuDistrict': {
      if (!geo.index.has(action.kod)) return state;
      const owner = plan.assign[action.kod] ?? null;
      return owner === activeId ? state : { ...state, activeId: owner };
    }
    case 'replacePlan': {
      const active = action.activeId ?? null;
      return { plan: action.plan, activeId: action.plan.districts.some((d) => d.id === active) ? active : null };
    }
  }
}
