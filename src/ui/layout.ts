/**
 * Widest viewport with the bottom-sheet layout. The CSS media queries in app.css repeat
 * this number (CSS cannot import it); change both together.
 */
const MOBILE_MAX_WIDTH = 1000;
export const MOBILE_QUERY = `(max-width: ${MOBILE_MAX_WIDTH}px)`;
/** Devices whose primary pointer cannot hover (phones, tablets): taps show an info card first. */
export const TOUCH_QUERY = '(hover: none)';
/** Gap between the map edge (or panel) and whatever is fitted into the view. */
export const FIT_MARGIN = 16;

interface Rect {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
}

interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Map padding that keeps fitted content clear of the panel and the toggle row: the panel
 * covers the bottom when it spans (nearly) the whole map width (bottom sheet), else the right side.
 */
export function mapPadding(map: Rect, panel: Rect, toggles?: Rect): Padding {
  const top = toggles ? Math.max(0, Math.round(toggles.bottom - map.top)) : 0;
  if (panel.width >= map.width * 0.9) {
    return { top, right: 0, bottom: Math.max(0, Math.round(map.bottom - panel.top)), left: 0 };
  }
  return { top, right: Math.max(0, Math.round(map.right - panel.left)), bottom: 0, left: 0 };
}
