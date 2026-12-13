import { fromPlanFile, toPlanFile, type PlanFile } from './codec';
import type { AppState, Geo } from './types';

export const PLAN_KEY = 'prgmaps.plan.v1';
/** The plan as it was before a share link replaced it. */
export const BACKUP_KEY = 'prgmaps.plan.backup.v1';
/**
 * Layer and list preferences. v2 came with the drafting-sheet design, whose defaults (no basemap)
 * every earlier visitor would otherwise never see: their v1 prefs, saved on every visit, are dropped.
 */
export const PREFS_KEY = 'prgmaps.ui.v2';
const LEGACY_PREFS_KEYS = ['prgmaps.ui.v1'];

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function memoryStorage(): KeyValueStorage {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, String(value)),
    removeItem: (key) => void items.delete(key),
  };
}

/**
 * `localStorage`, or an in-memory stand-in when the browser refuses it (blocked site data,
 * sandboxed iframe): the app then works but forgets the plan on reload.
 */
export function safeStorage(get: () => Storage = () => window.localStorage): KeyValueStorage {
  try {
    const storage = get();
    storage.getItem(PLAN_KEY);
    return storage;
  } catch {
    return memoryStorage();
  }
}

/** Writes an item; returns false when the storage refuses it (quota, privacy mode). */
function write(storage: KeyValueStorage, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

interface SavedPlan {
  file: PlanFile;
  /** Index of the active district, or null. */
  active: number | null;
}

export function savePlan(storage: KeyValueStorage, state: AppState, popYear: number, key = PLAN_KEY): boolean {
  const active = state.plan.districts.findIndex((d) => d.id === state.activeId);
  const saved: SavedPlan = { file: toPlanFile(state.plan, popYear), active: active >= 0 ? active : null };
  return write(storage, key, JSON.stringify(saved));
}

/** The saved state, or null when nothing (valid) is stored. */
export function loadPlan(storage: KeyValueStorage, geo: Geo, key = PLAN_KEY): AppState | null {
  try {
    const text = storage.getItem(key);
    if (!text) return null;
    const saved = JSON.parse(text) as Partial<SavedPlan>;
    const { plan } = fromPlanFile(saved.file, geo);
    const active = typeof saved.active === 'number' ? plan.districts[saved.active]?.id : undefined;
    return { plan, activeId: active ?? null };
  } catch {
    return null;
  }
}

export function removeItem(storage: KeyValueStorage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Nothing to do: the item stays, which is harmless.
  }
}

export interface Prefs {
  kuLabels: boolean;
  districtLabels: boolean;
  mcOverlay: boolean;
  basemap: boolean;
  sortByPop: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  kuLabels: true,
  districtLabels: true,
  mcOverlay: false,
  /** The bare drafting sheet; the basemap is an optional underlay. */
  basemap: false,
  sortByPop: false,
};

export function loadPrefs(storage: KeyValueStorage): Prefs {
  try {
    const saved = JSON.parse(storage.getItem(PREFS_KEY) ?? '{}') as Record<string, unknown>;
    const prefs = { ...DEFAULT_PREFS };
    for (const key of Object.keys(DEFAULT_PREFS) as (keyof Prefs)[]) {
      if (typeof saved[key] === 'boolean') prefs[key] = saved[key];
    }
    return prefs;
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

/** Saves the prefs and drops those stored under earlier keys. */
export function savePrefs(storage: KeyValueStorage, prefs: Prefs): boolean {
  for (const key of LEGACY_PREFS_KEYS) removeItem(storage, key);
  return write(storage, PREFS_KEY, JSON.stringify(prefs));
}
