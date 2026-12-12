import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Dataset } from '../data/dataset';
import type { MapController } from '../map/controller';
import type { Prefs } from '../state/persist';
import type { PresetId } from '../state/presets';
import type { Store } from '../state/store';
import type { DistrictId } from '../state/types';

/** User-level commands shared by the toolbar, menu, panel and keyboard shortcuts. */
export interface Commands {
  newDistrict(): void;
  deleteDistrict(id: DistrictId): void;
  share(): void;
  exportJson(): void;
  importJson(): void;
  applyPreset(id: PresetId): void;
  /** Brings back the plan saved before the last share link replaced it. */
  restoreBackup(): void;
  showHelp(): void;
  setPrefs(patch: Partial<Prefs>): void;
  startRename(id: DistrictId | null): void;
}

export interface AppContextValue {
  store: Store;
  data: Dataset;
  map: MapController | null;
  commands: Commands;
  prefs: Prefs;
  editingId: DistrictId | null;
  /** The primary pointer cannot hover (phone, tablet). */
  touch: boolean;
  /** A plan replaced by a share link can be restored. */
  hasBackup: boolean;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('AppContext missing');
  return ctx;
}
