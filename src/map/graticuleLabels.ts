import type { Map as MapLibreMap } from 'maplibre-gl';
import { graticuleTicks } from '../geo/graticule';
import { MOBILE_QUERY } from '../ui/layout';

/** Labels closer than this to the far edge, or to the corner where the two rows meet, are left out. */
const EDGE_PX = 48;
/** In the bottom-sheet layout the "Vrstvy" button sits in the top-left corner: top labels start right of it. */
const MOBILE_TOP_LEFT_PX = 112;
/** On wide screens the scale bar and north arrow stand in the bottom-left corner, up to 78 px above the bottom edge: left labels end above them. */
const SCALE_TOP_PX = 88;
/** Top labels (about 40 px wide) end left of the zoom buttons in the top-right corner. */
const TOP_RIGHT_PX = 96;

/**
 * Coordinates of the graticule written along the top and left edge of the view, like along the
 * frame of a map sheet: always readable whatever part of the city is shown, never over it.
 * DOM rather than a symbol layer, so they use the sheet's mono face and follow the view every
 * frame. Valid because the map cannot rotate or tilt: meridians stay vertical.
 */
export function addGraticuleLabels(map: MapLibreMap): () => void {
  const box = document.createElement('div');
  box.className = 'sheet-graticule';
  box.setAttribute('aria-hidden', 'true');
  map.getContainer().append(box);
  const spans = new Map<string, HTMLSpanElement>();
  const mobile = window.matchMedia(MOBILE_QUERY);

  const place = (key: string, text: string, x: number, y: number, axis: 'lon' | 'lat'): void => {
    let span = spans.get(key);
    if (!span) {
      span = document.createElement('span');
      span.className = `sheet-graticule-${axis}`;
      span.textContent = text;
      box.append(span);
      spans.set(key, span);
    }
    span.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };

  const update = (): void => {
    const width = box.clientWidth;
    const height = box.clientHeight;
    const topLeft = mobile.matches ? MOBILE_TOP_LEFT_PX : EDGE_PX;
    const leftBottom = mobile.matches ? EDGE_PX : SCALE_TOP_PX;
    const b = map.getBounds();
    const seen = new Set<string>();
    for (const t of graticuleTicks(b.getWest(), b.getEast())) {
      const x = map.project([t.deg, b.getNorth()]).x;
      if (x < topLeft || x > width - TOP_RIGHT_PX) continue;
      place(`lon${t.text}`, t.text, x, 0, 'lon');
      seen.add(`lon${t.text}`);
    }
    for (const t of graticuleTicks(b.getSouth(), b.getNorth())) {
      const y = map.project([b.getWest(), t.deg]).y;
      if (y < EDGE_PX || y > height - leftBottom) continue;
      place(`lat${t.text}`, t.text, 0, y, 'lat');
      seen.add(`lat${t.text}`);
    }
    for (const [key, span] of spans) {
      if (seen.has(key)) continue;
      span.remove();
      spans.delete(key);
    }
  };

  map.on('move', update);
  map.on('resize', update);
  update();
  return () => {
    map.off('move', update);
    map.off('resize', update);
    box.remove();
  };
}
