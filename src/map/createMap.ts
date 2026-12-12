import { Map as MapLibreMap, NavigationControl, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Bbox } from '../geo/geometry';

// MapLibre derives the worker location from its own module URL, which bundling breaks;
// point it at the worker file that Vite emits as an asset instead.
setWorkerUrl(workerUrl);

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const STYLE_TIMEOUT_MS = 6000;
/** Basemap layers that would compete with our own labels and borders. */
const DROPPED_SOURCE_LAYERS = new Set(['place', 'boundary']);
const DROPPED_LAYER_IDS = /shield/;
/** Street names stay for orientation but must not compete with the k.ú. names. */
const MUTED_SOURCE_LAYERS = new Set(['transportation_name']);

/**
 * Used when the basemap is unavailable. It has no glyphs URL, so MapLibre draws our
 * labels with local fonts instead of depending on the host that just failed.
 */
const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#f3f4f1' } }],
};

/**
 * The positron basemap without place labels, admin boundaries and road shields, with muted
 * street names; null when it cannot be loaded in time. Never rejects.
 */
export async function fetchBasemapStyle(): Promise<StyleSpecification | null> {
  try {
    const res = await fetch(STYLE_URL, { signal: AbortSignal.timeout(STYLE_TIMEOUT_MS) });
    if (!res.ok) return null;
    const style = (await res.json()) as StyleSpecification;
    style.layers = style.layers.flatMap((layer) => {
      const sourceLayer = 'source-layer' in layer ? layer['source-layer'] : undefined;
      if ((sourceLayer && DROPPED_SOURCE_LAYERS.has(sourceLayer)) || DROPPED_LAYER_IDS.test(layer.id)) return [];
      if (sourceLayer && MUTED_SOURCE_LAYERS.has(sourceLayer) && layer.type === 'symbol') {
        return [{ ...layer, paint: { ...layer.paint, 'text-opacity': 0.5 } }];
      }
      return [layer];
    });
    return style;
  } catch {
    return null;
  }
}

/** How far the view may be panned beyond Prague, in degrees. */
const PAN_MARGIN = { lon: 0.8, lat: 0.5 };

/**
 * Creates the map and resolves once its style is loaded (our layers need only the style, not
 * the basemap tiles). Rejects when MapLibre cannot start, e.g. without WebGL.
 */
export function createMap(container: HTMLElement, bounds: Bbox, basemap: StyleSpecification | null): Promise<MapLibreMap> {
  return new Promise((resolve, reject) => {
    try {
      const map = new MapLibreMap({
        container,
        style: basemap ?? FALLBACK_STYLE,
        bounds,
        maxBounds: [bounds[0] - PAN_MARGIN.lon, bounds[1] - PAN_MARGIN.lat, bounds[2] + PAN_MARGIN.lon, bounds[3] + PAN_MARGIN.lat],
        minZoom: 8.5,
        maxZoom: 16,
        boxZoom: false,
        doubleClickZoom: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: false,
        // Symbols appear at once: district labels are re-laid out on every edit and would blink.
        fadeDuration: 0,
        locale: {
          'NavigationControl.ZoomIn': 'Přiblížit',
          'NavigationControl.ZoomOut': 'Oddálit',
          'Map.Title': 'Mapa',
        },
      });
      map.once('style.load', () => resolve(map));
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}
