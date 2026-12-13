import type { Map as MapLibreMap, MapLayerMouseEvent, MapMouseEvent, PointLike } from 'maplibre-gl';
import type { Dataset } from '../data/dataset';
import type { Store } from '../state/store';
import { TOUCH_QUERY } from '../ui/layout';
import { LAYER, SRC } from './layers';

export interface HoverInfo {
  index: number;
  /** Pointer position relative to the map container. */
  x: number;
  y: number;
  /** Shown after a tap on a touch device: an info card with an action, not a hover tooltip. */
  card: boolean;
}

/** The hover highlight of one k.ú. (feature-state `hover`), shared by the map and the panel. */
export interface HoverHighlight {
  set(index: number | null): void;
}

export function createHoverHighlight(map: MapLibreMap): HoverHighlight {
  let current: number | null = null;
  return {
    set(index) {
      if (index === current) return;
      if (current !== null) map.setFeatureState({ source: SRC.ku, id: current }, { hover: false });
      current = index;
      if (index !== null) map.setFeatureState({ source: SRC.ku, id: index }, { hover: true });
    },
  };
}

/** Inputs that take no typing, such as the layer checkboxes: Shift still means painting with one focused. */
const NON_TEXT_INPUTS: ReadonlySet<string> = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image']);

/** Like `targetKind` in ui/shortcuts.ts it lets a focused checkbox through; unlike it, also the other inputs that take no typing. */
const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  !(target instanceof HTMLInputElement && NON_TEXT_INPUTS.has(target.type)) &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/**
 * Mouse and touch handling. Mouse: hover tooltip, click to toggle, right-click / Alt+click to
 * activate a district, Shift+drag to paint (one undo step per stroke). Touch: a tap shows an
 * info card with the action; tapping the same k.ú. again runs it.
 */
export function bindInteraction(
  map: MapLibreMap,
  data: Dataset,
  store: Store,
  hover: HoverHighlight,
  onHover: (info: HoverInfo | null) => void,
): { closeCard(): void; dispose(): void } {
  const container = map.getCanvasContainer();
  const touchOnly = window.matchMedia(TOUCH_QUERY);
  let painting = false;
  let lastPainted: number | null = null;
  /** The click that ends a Shift stroke must not toggle the k.ú. again. */
  let suppressClick = false;
  let cardIndex: number | null = null;

  const indexAt = (point: PointLike): number | null => {
    const f = map.queryRenderedFeatures(point, { layers: [LAYER.fill] })[0];
    return typeof f?.id === 'number' ? f.id : null;
  };
  const kodOf = (index: number): string => data.kus[index]!.kod;
  const eventIndex = (e: MapLayerMouseEvent): number | null => {
    const id = e.features?.[0]?.id;
    return typeof id === 'number' ? id : null;
  };
  const closeCard = (): void => {
    if (cardIndex === null) return;
    cardIndex = null;
    hover.set(null);
    onHover(null);
  };
  const paint = (index: number): void => {
    if (index === lastPainted) return;
    lastPainted = index;
    store.dispatch({ type: 'paintKu', kod: kodOf(index) });
  };

  const onMove = (e: MapLayerMouseEvent): void => {
    if (cardIndex !== null) return;
    const index = eventIndex(e);
    hover.set(index);
    onHover(index === null ? null : { index, x: e.point.x, y: e.point.y, card: false });
    if (painting && index !== null) paint(index);
  };
  const onLeave = (): void => {
    if (cardIndex !== null) return;
    hover.set(null);
    onHover(null);
  };
  const onClick = (e: MapLayerMouseEvent): void => {
    const index = eventIndex(e);
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (index === null || e.originalEvent.shiftKey) return;
    const kod = kodOf(index);
    const touch = (e.originalEvent as PointerEvent).pointerType === 'touch' || touchOnly.matches;
    if (touch) {
      if (cardIndex === index) {
        store.dispatch({ type: 'toggleKu', kod });
        return;
      }
      cardIndex = index;
      hover.set(index);
      onHover({ index, x: e.point.x, y: e.point.y, card: true });
      return;
    }
    if (e.originalEvent.altKey) store.dispatch({ type: 'activateKuDistrict', kod });
    else store.dispatch({ type: 'toggleKu', kod });
  };
  /** A tap or click outside Prague closes the card. */
  const onMapClick = (e: MapMouseEvent): void => {
    if (indexAt(e.point) === null) closeCard();
  };
  const onMoveStart = (e: { originalEvent?: Event }): void => {
    if (e.originalEvent) closeCard();
  };
  const onContext = (e: MapLayerMouseEvent): void => {
    const index = eventIndex(e);
    e.preventDefault();
    if (index !== null) store.dispatch({ type: 'activateKuDistrict', kod: kodOf(index) });
  };

  // Capture phase on the container runs before MapLibre's own drag-pan handler.
  const onMouseDown = (e: MouseEvent): void => {
    if (!e.shiftKey || e.button !== 0) {
      suppressClick = false;
      return;
    }
    const rect = container.getBoundingClientRect();
    const index = indexAt([e.clientX - rect.left, e.clientY - rect.top]);
    map.dragPan.disable();
    painting = true;
    suppressClick = true;
    lastPainted = null;
    store.dispatch({ type: 'beginStroke' });
    if (index !== null) paint(index);
    e.preventDefault();
  };
  const onMouseUp = (): void => {
    if (!painting) return;
    painting = false;
    store.dispatch({ type: 'endStroke' });
    map.dragPan.enable();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Shift') return;
    container.classList.toggle('is-painting', e.type === 'keydown' && !isTyping(e.target));
  };
  const onBlur = (): void => {
    onMouseUp();
    container.classList.remove('is-painting');
  };

  map.on('mousemove', LAYER.fill, onMove);
  map.on('mouseleave', LAYER.fill, onLeave);
  map.on('click', LAYER.fill, onClick);
  map.on('click', onMapClick);
  map.on('movestart', onMoveStart);
  map.on('contextmenu', LAYER.fill, onContext);
  container.addEventListener('mousedown', onMouseDown, { capture: true });
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', onBlur);

  const dispose = (): void => {
    map.off('mousemove', LAYER.fill, onMove);
    map.off('mouseleave', LAYER.fill, onLeave);
    map.off('click', LAYER.fill, onClick);
    map.off('click', onMapClick);
    map.off('movestart', onMoveStart);
    map.off('contextmenu', LAYER.fill, onContext);
    container.removeEventListener('mousedown', onMouseDown, { capture: true });
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    window.removeEventListener('blur', onBlur);
  };
  return { closeCard, dispose };
}
