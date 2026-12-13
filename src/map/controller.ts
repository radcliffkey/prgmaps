import type { IControl, Map as MapLibreMap, PaddingOptions, StyleSpecification } from 'maplibre-gl';
import type { Dataset } from '../data/dataset';
import type { Prefs } from '../state/persist';
import type { Store } from '../state/store';
import type { KuCode } from '../state/types';
import { FIT_MARGIN } from '../ui/layout';
import { S } from '../ui/strings';
import { createMap } from './createMap';
import { addGraticuleLabels } from './graticuleLabels';
import { bindInteraction, createHoverHighlight, type HoverInfo } from './interaction';
import { addLayers, LAYER, OWN_LAYERS, setUnderlay, SRC } from './layers';
import { createMapSync } from './sync';

export interface MapController {
  applyPrefs(prefs: Prefs): void;
  /** Briefly outlines the given k.ú. */
  flash(codes: KuCode[]): void;
  /** Hover highlight driven from the panel. */
  highlight(kod: KuCode | null): void;
  fitAll(animate?: boolean): void;
  /** Sets the area hidden under the panel; re-fits Prague when the user has not moved the map since. */
  setPadding(padding: PaddingOptions): void;
  /** Closes the touch info card. */
  closeCard(): void;
  /** Resolves when the map has been drawn for the first time (or after a timeout). */
  ready: Promise<void>;
  destroy(): void;
}

interface MapCallbacks {
  onHover(info: HoverInfo | null): void;
  /** The k.ú. under the centre of the view when zoomed in so far that no k.ú. name may be visible. */
  onCenterKu(index: number | null): void;
}

/** From this zoom the view can be inside one k.ú., so the panel reports which one. */
const READOUT_ZOOM = 13.5;
const FLASH_MS = 1400;
const READY_TIMEOUT_MS = 8000;

/** Four corner brackets: the whole city framed. */
const FIT_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

/** "Show all of Prague" button, grouped with the zoom buttons. */
function fitControl(onClick: () => void): IControl {
  const box = document.createElement('div');
  box.className = 'maplibregl-ctrl maplibregl-ctrl-group';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ctrl-fit';
  button.title = S.fitMap;
  button.setAttribute('aria-label', S.fitMap);
  button.innerHTML = FIT_ICON;
  button.addEventListener('click', onClick);
  box.append(button);
  return { onAdd: () => box, onRemove: () => box.remove() };
}

const visibility = (on: boolean): 'visible' | 'none' => (on ? 'visible' : 'none');

export async function createMapController(
  container: HTMLElement,
  data: Dataset,
  store: Store,
  basemap: StyleSpecification | null,
  /** Applied before the first frame, so a layer that is switched off never shows up. */
  initialPrefs: Prefs,
  callbacks: MapCallbacks,
): Promise<MapController> {
  const map: MapLibreMap = await createMap(container, data.bounds, basemap);
  // Handy for debugging in the browser console during development.
  if (import.meta.env.DEV) Object.assign(window, { __map: map });

  /** True while the view is the one `fitAll` produced, so layout changes may re-fit it. */
  let fitted = true;
  const fitAll = (animate = true): void => {
    map.fitBounds(data.bounds, { padding: FIT_MARGIN, animate });
    fitted = true;
  };
  map.on('movestart', (e: { originalEvent?: Event }) => {
    if (e.originalEvent) fitted = false;
  });
  map.addControl(fitControl(() => fitAll()), 'top-right');

  /** Everything the basemap toggle hides: the underlay, but not the paper background nor our own river. */
  const basemapLayers = map
    .getStyle()
    .layers.filter((l) => l.type !== 'background' && !OWN_LAYERS.has(l.id))
    .map((l) => l.id);
  addLayers(map, data);
  const removeGraticuleLabels = addGraticuleLabels(map);
  const sync = createMapSync(map, data);
  sync(null, store.getState().present);
  const unsubscribe = store.subscribe((next, prev) => sync(prev.present, next.present));
  const hover = createHoverHighlight(map);
  const interaction = bindInteraction(map, data, store, hover, callbacks.onHover);

  const reportCenter = (): void => {
    if (map.getZoom() < READOUT_ZOOM) return callbacks.onCenterKu(null);
    const f = map.queryRenderedFeatures(map.project(map.getCenter()), { layers: [LAYER.fill] })[0];
    callbacks.onCenterKu(typeof f?.id === 'number' ? f.id : null);
  };
  map.on('moveend', reportCenter);

  const ready = new Promise<void>((resolve) => {
    map.once('idle', () => resolve());
    setTimeout(resolve, READY_TIMEOUT_MS);
  });

  let prefs: Prefs | null = null;
  let flashed: number[] = [];
  let flashTimer: ReturnType<typeof setTimeout> | undefined;
  const setFlash = (indices: number[], on: boolean): void => {
    for (const i of indices) map.setFeatureState({ source: SRC.ku, id: i }, { flash: on });
  };

  const applyPrefs = (next: Prefs): void => {
    const changed = (key: keyof Prefs): boolean => prefs === null || prefs[key] !== next[key];
    if (changed('kuLabels')) {
      for (const id of [LAYER.kuLabels, LAYER.kuLabelsMajor]) map.setLayoutProperty(id, 'visibility', visibility(next.kuLabels));
    }
    if (changed('districtLabels')) {
      for (const id of [LAYER.districtNames, LAYER.districtBadges]) map.setLayoutProperty(id, 'visibility', visibility(next.districtLabels));
    }
    if (changed('mcOverlay')) map.setLayoutProperty(LAYER.mc, 'visibility', visibility(next.mcOverlay));
    if (changed('basemap')) {
      for (const id of basemapLayers) map.setLayoutProperty(id, 'visibility', visibility(next.basemap));
      setUnderlay(map, next.basemap && basemapLayers.length > 0);
    }
    prefs = next;
  };
  applyPrefs(initialPrefs);

  return {
    applyPrefs,
    flash(codes) {
      clearTimeout(flashTimer);
      setFlash(flashed, false);
      flashed = codes.flatMap((kod) => data.index.get(kod) ?? []);
      setFlash(flashed, true);
      flashTimer = setTimeout(() => {
        setFlash(flashed, false);
        flashed = [];
      }, FLASH_MS);
    },
    highlight(kod) {
      hover.set(kod === null ? null : (data.index.get(kod) ?? null));
    },
    fitAll,
    setPadding(padding) {
      map.setPadding(padding);
      if (fitted) fitAll(false);
    },
    closeCard: interaction.closeCard,
    ready,
    destroy() {
      clearTimeout(flashTimer);
      unsubscribe();
      interaction.dispose();
      removeGraticuleLabels();
      map.remove();
    },
  };
}
