/**
 * Widest viewport with the bottom-sheet layout. The CSS media queries in app.css and map.css
 * repeat this number (CSS cannot import it); change both together.
 */
const MOBILE_MAX_WIDTH = 1000;
export const MOBILE_QUERY = `(max-width: ${MOBILE_MAX_WIDTH}px)`;
/** Devices whose primary pointer cannot hover (phones, tablets): taps show an info card first. */
export const TOUCH_QUERY = '(hover: none)';
/** Gap between the map edge (or panel) and whatever is fitted into the view. */
export const FIT_MARGIN = 16;

/**
 * Elements inside the map area that permanently cover part of it: MapLibre's controls (zoom,
 * scale, …) and our own boxes marked `data-map-cover` (layer toggles, attribution). Transient
 * things (tooltip, toasts, readout) are left out: they must not move the fitted city.
 */
export const MAP_COVER_SELECTOR = '.maplibregl-ctrl, [data-map-cover]';

interface Rect {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Map padding that keeps fitted content clear of everything covering the map: the bottom
 * sheet, a panel overlapping it, the controls in its corners. Covers are taken largest first,
 * each against the area the earlier ones left free, so a button sitting on top of the sheet
 * extends the sheet instead of counting from the far edge. Each is cut off along the cheaper
 * axis, the one where it takes the smaller fraction of the free area: a wide, low box pads
 * the nearer of top / bottom, a tall, narrow one the nearer of left / right. Covers outside
 * the free area (a panel beside the map, a control over the sheet) do not count.
 */
export function mapPadding(map: Rect, covers: readonly Rect[]): Padding {
  const pad: Padding = { top: 0, right: 0, bottom: 0, left: 0 };
  const area = (r: Rect): number => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
  for (const c of [...covers].sort((a, b) => area(b) - area(a))) {
    const free = { top: map.top + pad.top, right: map.right - pad.right, bottom: map.bottom - pad.bottom, left: map.left + pad.left };
    const left = Math.max(c.left, free.left);
    const right = Math.min(c.right, free.right);
    const top = Math.max(c.top, free.top);
    const bottom = Math.min(c.bottom, free.bottom);
    if (right <= left || bottom <= top) continue;
    if ((bottom - top) / (free.bottom - free.top) <= (right - left) / (free.right - free.left)) {
      if (top - free.top < free.bottom - bottom) pad.top = bottom - map.top;
      else pad.bottom = map.bottom - top;
    } else if (left - free.left < free.right - right) {
      pad.left = right - map.left;
    } else {
      pad.right = map.right - left;
    }
  }
  return { top: Math.round(pad.top), right: Math.round(pad.right), bottom: Math.round(pad.bottom), left: Math.round(pad.left) };
}

const samePadding = (a: Padding, b: Padding): boolean =>
  a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;

/** What fitting the city into the map depends on: the size of the map area and its padding. */
export interface MapFrame {
  width: number;
  height: number;
  padding: Padding;
}

/** The frame of the map area `map` with whatever covers it (see {@link mapPadding}), in whole pixels. */
export function mapFrame(map: Rect & { width: number; height: number }, covers: readonly Rect[]): MapFrame {
  return { width: Math.round(map.width), height: Math.round(map.height), padding: mapPadding(map, covers) };
}

/**
 * Whether two frames fit the city the same way. A re-fit resizes the scale bar, which reports
 * a resize again: only a frame that really changed may re-fit, or the two would loop.
 */
export const sameFrame = (a: MapFrame, b: MapFrame): boolean =>
  a.width === b.width && a.height === b.height && samePadding(a.padding, b.padding);
