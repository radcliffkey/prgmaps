import type { JSX } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { StyleSpecification } from 'maplibre-gl';
import type { Dataset } from '../data/dataset';
import { createMapController, type MapController } from '../map/controller';
import type { HoverInfo } from '../map/interaction';
import { decodeShare, encodeShare, parsePlanFile, PlanFormatError, toPlanFile } from '../state/codec';
import { isLastStep } from '../state/history';
import { createObservable } from '../state/observable';
import {
  BACKUP_KEY,
  loadPlan,
  loadPrefs,
  removeItem,
  savePlan,
  savePrefs,
  type KeyValueStorage,
  type Prefs,
} from '../state/persist';
import { presetPlan } from '../state/presets';
import { orderedDistricts, planStats } from '../state/selectors';
import type { Store } from '../state/store';
import type { AppState, DistrictId, Plan } from '../state/types';
import { Attribution } from './Attribution';
import { AppContext, type AppContextValue, type Commands } from './context';
import { Header } from './Header';
import { HelpDialog } from './HelpDialog';
import { useHistory, useMedia } from './hooks';
import { MAP_COVER_SELECTOR, mapFrame, MOBILE_QUERY, sameFrame, TOUCH_QUERY, type MapFrame } from './layout';
import { MapToggles } from './MapToggles';
import { Panel } from './Panel';
import { Readout } from './Readout';
import { ShareDialog } from './ShareDialog';
import { shortcutFor, targetKind } from './shortcuts';
import { S } from './strings';
import { Toasts, type ToastAction, type ToastItem } from './Toast';
import { Tooltip } from './Tooltip';

const SAVE_DEBOUNCE_MS = 300;
const SHARE_PREFIX = '#p=';

interface Props {
  store: Store;
  data: Dataset;
  storage: KeyValueStorage;
  /** The basemap style, fetched in parallel with the data; null when unavailable. */
  basemap: Promise<StyleSpecification | null>;
}

type MapStatus = 'loading' | 'ready' | 'failed';

export function App({ store, data, storage, basemap }: Props): JSX.Element {
  const hist = useHistory(store);
  const [prefs, setPrefsState] = useState<Prefs>(() => loadPrefs(storage));
  const [map, setMap] = useState<MapController | null>(null);
  const [mapStatus, setMapStatus] = useState<MapStatus>('loading');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<DistrictId | null>(null);
  /** The current-MČ preset note, shown while the plan is still the one the preset produced. */
  const [mcNote, setMcNote] = useState<{ plan: Plan; count: number } | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [hasBackup, setHasBackup] = useState(() => loadPlan(storage, data, BACKUP_KEY) !== null);
  const mobile = useMedia(MOBILE_QUERY);
  const touch = useMedia(TOUCH_QUERY);
  const mapWrapRef = useRef<HTMLElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const hover = useMemo(() => createObservable<HoverInfo | null>(null), []);
  const centerKu = useMemo(() => createObservable<number | null>(null), []);
  const toastId = useRef(0);

  const dismissToast = useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);
  const toast = useCallback((text: string, kind: ToastItem['kind'] = 'info', action?: ToastAction) => {
    const id = ++toastId.current;
    setToasts((ts) => [...ts.slice(-2), { id, text, kind, action }]);
  }, []);

  /** Runs a plan change and toasts `text`, with a "Vrátit" that undoes exactly that change (if it made one). */
  const withUndo = useCallback(
    (text: string, change: () => void): void => {
      const before = store.getState().present;
      change();
      if (!isLastStep(store.getState(), before)) {
        toast(text);
        return;
      }
      toast(text, 'info', {
        label: S.toastUndoAction,
        available: () => isLastStep(store.getState(), before),
        run: () => store.dispatch({ type: 'undoStep', before }),
      });
    },
    [store, toast],
  );

  const restore = useCallback(
    (state: AppState) => {
      store.dispatch({ type: 'replacePlan', plan: state.plan, activeId: state.activeId });
      removeItem(storage, BACKUP_KEY);
      setHasBackup(false);
      setMcNote(null);
    },
    [store, storage],
  );

  // Autosave (debounced, flushed when the page is hidden).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let warned = false;
    const save = (): void => {
      clearTimeout(timer);
      timer = undefined;
      if (!savePlan(storage, store.getState().present, data.meta.popYear) && !warned) {
        warned = true;
        toast(S.toastStorageFailed, 'error');
      }
    };
    const unsubscribe = store.subscribe((next, prev) => {
      if (next.present === prev.present) return;
      clearTimeout(timer);
      timer = setTimeout(save, SAVE_DEBOUNCE_MS);
    });
    const onHide = (): void => {
      if (timer !== undefined) save();
    };
    window.addEventListener('pagehide', onHide);
    return () => {
      onHide();
      unsubscribe();
      window.removeEventListener('pagehide', onHide);
    };
  }, [store, storage, data, toast]);

  // Share links: on start and when a link is pasted into the open tab. The current plan is
  // backed up first, so "Vrátit" (or the menu, after a reload) brings it back.
  useEffect(() => {
    const load = async (): Promise<void> => {
      if (!location.hash.startsWith(SHARE_PREFIX)) return;
      const text = location.hash.slice(SHARE_PREFIX.length);
      // Cleared before decoding, so a link that breaks the page is not retried on reload.
      window.history.replaceState(null, '', location.pathname + location.search);
      try {
        const plan = await decodeShare(text, data);
        const before = store.getState().present;
        savePlan(storage, before, data.meta.popYear, BACKUP_KEY);
        setHasBackup(true);
        store.dispatch({ type: 'replacePlan', plan });
        setMcNote(null);
        let restored = false;
        toast(S.toastSharedLoaded, 'info', {
          label: S.toastUndoAction,
          available: () => !restored,
          run: () => {
            restored = true;
            restore(before);
          },
        });
      } catch (err) {
        toast(err instanceof PlanFormatError ? err.message : S.dataLoadFailed, 'error');
      }
    };
    const onHashChange = (): void => void load();
    onHashChange();
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [store, storage, data, toast, restore]);

  // Map lifecycle.
  useEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    let controller: MapController | null = null;
    let cancelled = false;
    void (async () => {
      const style = await basemap;
      if (cancelled) return;
      if (!style) toast(S.toastBasemapFailed, 'error');
      try {
        const c = await createMapController(el, data, store, style, prefsRef.current, { onHover: hover.set, onCenterKu: centerKu.set });
        if (cancelled) {
          c.destroy();
          return;
        }
        setMap((controller = c));
        await c.ready;
        if (!cancelled) setMapStatus('ready');
      } catch (err) {
        console.error(err);
        if (!cancelled) setMapStatus('failed');
      }
    })();
    return () => {
      cancelled = true;
      controller?.destroy();
      setMap(null);
    };
  }, [data, store, basemap, hover, centerKu, toast]);

  useEffect(() => {
    savePrefs(storage, prefs);
  }, [storage, prefs]);

  useEffect(() => {
    map?.applyPrefs(prefs);
  }, [map, prefs]);

  // Map padding follows whatever covers the map: the bottom sheet on phones, the controls and
  // boxes in its corners. Re-collected when the layout switches, since the toggles change shape.
  useEffect(() => {
    const wrap = mapWrapRef.current;
    const panel = panelRef.current;
    if (!map || !wrap || !panel) return;
    const covers = (): Element[] => [panel, ...wrap.querySelectorAll(MAP_COVER_SELECTOR)];
    let last: MapFrame | null = null;
    // ResizeObserver already reports at most once per frame, also while the sheet animates.
    // Setting the padding re-fits the city while the view is still the fitted one, so a new
    // size of the map area must pass even when the padding stays the same.
    const update = (): void => {
      const next = mapFrame(wrap.getBoundingClientRect(), covers().map((el) => el.getBoundingClientRect()));
      if (last && sameFrame(last, next)) return;
      last = next;
      map.setPadding(next.padding);
    };
    const observer = new ResizeObserver(update);
    observer.observe(wrap);
    for (const el of covers()) observer.observe(el);
    return () => observer.disconnect();
  }, [map, mobile]);

  // Leave the rename mode when its district disappears (undo, delete).
  useEffect(() => {
    if (editingId && !hist.present.plan.districts.some((d) => d.id === editingId)) setEditingId(null);
  }, [hist, editingId]);

  const setPrefs = useCallback((patch: Partial<Prefs>) => setPrefsState((p) => ({ ...p, ...patch })), []);

  const commands: Commands = useMemo(
    () => ({
      newDistrict() {
        const { plan, activeId } = store.getState().present;
        // An empty active district is only renamed: pressing N twice must not stack empty districts.
        if (activeId !== null && planStats(plan, data).byDistrict.get(activeId)?.kuCount === 0) {
          setEditingId(activeId);
          return;
        }
        store.dispatch({ type: 'createDistrict' });
        const id = store.getState().present.activeId;
        if (id) setEditingId(id);
        setCollapsed(false);
      },
      deleteDistrict(id) {
        const d = store.getState().present.plan.districts.find((x) => x.id === id);
        if (d) withUndo(S.toastDeleted(d.name), () => store.dispatch({ type: 'deleteDistrict', id }));
      },
      async share() {
        try {
          const url = `${location.origin}${location.pathname}${SHARE_PREFIX}${await encodeShare(store.getState().present.plan, data)}`;
          try {
            await navigator.clipboard.writeText(url);
            toast(S.toastLinkCopied);
          } catch {
            setShareUrl(url);
          }
        } catch (err) {
          toast(err instanceof PlanFormatError ? err.message : S.toastShareFailed, 'error');
        }
      },
      exportJson() {
        const file = toPlanFile(store.getState().present.plan, data.meta.popYear);
        const blob = new Blob([`${JSON.stringify(file, null, 2)}\n`], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'praha-po-svem.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      },
      importJson() {
        fileRef.current?.click();
      },
      applyPreset(id) {
        const plan = presetPlan(id, data);
        withUndo(S.toastPresetLoaded(S.preset[id]), () => store.dispatch({ type: 'replacePlan', plan }));
        setMcNote(id === 'currentMc' ? { plan, count: plan.districts.length } : null);
        setCollapsed(false);
      },
      restoreBackup() {
        const backup = loadPlan(storage, data, BACKUP_KEY);
        if (backup) withUndo(S.toastBackupRestored, () => restore(backup));
      },
      showHelp: () => setHelpOpen(true),
      setPrefs,
      startRename: (id) => setEditingId(id),
    }),
    [store, data, storage, toast, withUndo, restore, setPrefs],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (document.querySelector('dialog[open]')) return;
      const { plan, activeId } = store.getState().present;
      const order = orderedDistricts(plan, planStats(plan, data), prefsRef.current.sortByPop).map((d) => d.id);
      const input = { key: e.key, mod: e.ctrlKey || e.metaKey, shift: e.shiftKey, alt: e.altKey, target: targetKind(e.target) };
      const shortcut = shortcutFor(input, activeId, order);
      if (!shortcut) return;
      e.preventDefault();
      switch (shortcut.kind) {
        case 'undo':
        case 'redo':
          store.dispatch({ type: shortcut.kind });
          break;
        case 'newDistrict':
          commands.newDistrict();
          break;
        case 'deselect':
          store.dispatch({ type: 'setActive', id: null });
          break;
        case 'select':
          store.dispatch({ type: 'setActive', id: shortcut.id });
          break;
        case 'rename':
          setEditingId(shortcut.id);
          break;
        case 'delete':
          commands.deleteDistrict(shortcut.id);
          break;
        case 'togglePref':
          setPrefsState((p) => ({ ...p, [shortcut.pref]: !p[shortcut.pref] }));
          break;
        case 'help':
          setHelpOpen(true);
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [store, data, commands]);

  const onFile = async (e: Event): Promise<void> => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const { plan, dropped, duplicates } = parsePlanFile(await file.text(), data);
      withUndo(S.toastImported(plan.districts.length, dropped.length, duplicates.length), () =>
        store.dispatch({ type: 'replacePlan', plan }),
      );
      setMcNote(null);
    } catch (err) {
      toast(err instanceof PlanFormatError ? err.message : S.toastImportFailed, 'error');
    }
  };

  const ctx: AppContextValue = useMemo(
    () => ({ store, data, map, commands, prefs, editingId, touch, hasBackup }),
    [store, data, map, commands, prefs, editingId, touch, hasBackup],
  );
  const sheetCollapsed = mobile && collapsed;

  return (
    <AppContext.Provider value={ctx}>
      <div class={`app${sheetCollapsed ? ' sheet-collapsed' : ''}`}>
        <div class="sheet">
          <Header history={hist} />
          <main class="map-wrap" ref={mapWrapRef}>
            <div class="map" ref={mapRef} aria-label={S.mapLabel} />
            {mapStatus !== 'ready' && (
              <div class={`map-status${mapStatus === 'failed' ? ' is-error' : ''}`} role={mapStatus === 'failed' ? 'alert' : 'status'}>
                <p>{mapStatus === 'failed' ? S.mapFailed : S.loading}</p>
              </div>
            )}
            <MapToggles mobile={mobile} />
            <Tooltip hover={hover} />
            <Readout centerKu={centerKu} />
            <Attribution key={String(mobile)} collapsible={mobile} />
            <Toasts items={toasts} onDismiss={dismissToast} />
          </main>
          <Panel
            panelRef={panelRef}
            history={hist}
            mcNote={mcNote !== null && mcNote.plan === hist.present.plan ? mcNote.count : null}
            onDismissMcNote={() => setMcNote(null)}
            mobile={mobile}
            collapsed={sheetCollapsed}
            onToggleCollapsed={() => setCollapsed((c) => !c)}
          />
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={onFile} />
        {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} />}
        {shareUrl && <ShareDialog url={shareUrl} onClose={() => setShareUrl(null)} />}
      </div>
    </AppContext.Provider>
  );
}
