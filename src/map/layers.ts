import { feature } from 'topojson-client';
import type { ExpressionSpecification, Map as MapLibreMap, SymbolLayerSpecification } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import type { Dataset } from '../data/dataset';
import { formatPeopleShort } from '../ui/format';

export const SRC = {
  ku: 'ku',
  kuPoints: 'ku-points',
  borders: 'district-borders',
  outline: 'prague-outline',
  active: 'active-outline',
  districtPoints: 'district-points',
  mc: 'mc',
} as const;

export const LAYER = {
  fill: 'ku-fill',
  line: 'ku-line',
  flash: 'ku-flash',
  mc: 'mc-line',
  borders: 'district-borders',
  outline: 'prague-outline',
  activeCasing: 'active-outline-casing',
  active: 'active-outline',
  kuLabelsMajor: 'ku-labels-major',
  kuLabels: 'ku-labels',
  districtLabels: 'district-labels',
} as const;

export const OWN_LAYERS: ReadonlySet<string> = new Set(Object.values(LAYER));

export const EMPTY_FC: FeatureCollection = { type: 'FeatureCollection', features: [] };

const MAP_COLORS = {
  ink: '#111827',
  border: '#1f2937',
  kuLine: 'rgba(55, 65, 81, 0.38)',
  kuLabel: '#374151',
  halo: 'rgba(255, 255, 255, 0.92)',
  flash: '#f59e0b',
  mc: '#7c3aed',
  unassigned: '#ffffff',
};

/** Zoom from which k.ú. labels also show the population (layout zooms are evaluated per integer tile zoom). */
const DETAIL_ZOOM = 12;
/** Below this zoom only the most populous k.ú. are labelled. */
const ALL_KU_LABELS_ZOOM = 9.8;
const MAJOR_KU_COUNT = 20;
/** District labels: name only below this zoom, name + population above. */
const DISTRICT_DETAIL_ZOOM = 11.5;
/** From this zoom district labels shrink to a coloured dot + name (the k.ú. labels take over). */
const DISTRICT_DOT_ZOOM = 12.3;

const FONT_REGULAR = ['Noto Sans Regular'];
const FONT_BOLD = ['Noto Sans Bold'];

const state = (key: string): ExpressionSpecification => ['boolean', ['feature-state', key], false];

/** Basemap layers lifted above our fills so the rivers stay visible. */
const WATER_LAYERS = ['water', 'waterway'];

/** First basemap symbol layer: our fills go right below it, over roads and buildings. */
function firstSymbolLayer(map: MapLibreMap): string | undefined {
  return map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
}

const kuLabelLayout: SymbolLayerSpecification['layout'] = {
  'text-field': [
    'step', ['zoom'],
    ['get', 'nazev'],
    DETAIL_ZOOM,
    ['format', ['get', 'nazev'], {}, '\n', {}, ['get', 'popText'], { 'font-scale': 0.86 }],
  ],
  'text-font': FONT_REGULAR,
  'text-size': ['interpolate', ['linear'], ['zoom'], 10, 10.5, 12, 12, 14, 13.5],
  'text-line-height': 1.15,
  'text-max-width': 8,
  'text-padding': 3,
  'symbol-sort-key': ['-', 0, ['get', 'pop']],
};

const kuLabelPaint: SymbolLayerSpecification['paint'] = {
  'text-color': ['interpolate', ['linear'], ['zoom'], 10, MAP_COLORS.kuLabel, 12, MAP_COLORS.border],
  'text-halo-color': MAP_COLORS.halo,
  'text-halo-width': 1.6,
  'text-halo-blur': 0.3,
};

export function addLayers(map: MapLibreMap, data: Dataset): void {
  const polygons = feature(data.topology, data.topology.objects.ku);
  map.addSource(SRC.ku, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: polygons.features.map((f, i) => ({ ...f, id: i })) },
  });
  const majorPop = [...data.kus.map((k) => k.pop)].sort((a, b) => b - a)[MAJOR_KU_COUNT - 1] ?? 0;
  const points: FeatureCollection<Point> = {
    type: 'FeatureCollection',
    features: data.kus.map((k, i) => ({
      type: 'Feature',
      id: i,
      geometry: { type: 'Point', coordinates: [k.lx, k.ly] },
      properties: { nazev: k.nazev, popText: formatPeopleShort(k.pop), pop: k.pop, major: k.pop >= majorPop },
    })),
  };
  map.addSource(SRC.kuPoints, { type: 'geojson', data: points });
  for (const id of [SRC.borders, SRC.outline, SRC.active, SRC.districtPoints]) {
    map.addSource(id, { type: 'geojson', data: EMPTY_FC });
  }
  map.addSource(SRC.mc, { type: 'geojson', data: data.mcLines });

  const anchor = firstSymbolLayer(map);
  map.addLayer(
    {
      id: LAYER.fill,
      type: 'fill',
      source: SRC.ku,
      paint: {
        'fill-color': ['coalesce', ['feature-state', 'color'], MAP_COLORS.unassigned],
        'fill-opacity': [
          'case',
          ['all', state('hover'), state('assigned')], 0.86,
          state('hover'), 0.55,
          state('active'), 0.8,
          state('assigned'), ['case', state('dimmed'), 0.42, 0.62],
          0.35,
        ],
        'fill-opacity-transition': { duration: 120 },
      },
    },
    anchor,
  );
  for (const id of WATER_LAYERS) if (map.getLayer(id)) map.moveLayer(id, anchor);

  map.addLayer({
    id: LAYER.line,
    type: 'line',
    source: SRC.ku,
    paint: {
      'line-color': MAP_COLORS.kuLine,
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.5, 14, 1],
    },
  });
  map.addLayer({
    id: LAYER.flash,
    type: 'line',
    source: SRC.ku,
    paint: {
      'line-color': MAP_COLORS.flash,
      'line-width': 3,
      'line-opacity': ['case', state('flash'), 1, 0],
      'line-opacity-transition': { duration: 250 },
    },
  });
  map.addLayer({
    id: LAYER.mc,
    type: 'line',
    source: SRC.mc,
    layout: { visibility: 'none', 'line-join': 'round' },
    paint: {
      'line-color': MAP_COLORS.mc,
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.1, 14, 2],
      'line-dasharray': [2.5, 1.6],
      'line-opacity': 0.85,
    },
  });
  map.addLayer({
    id: LAYER.borders,
    type: 'line',
    source: SRC.borders,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: {
      'line-color': MAP_COLORS.border,
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.5, 14, 3],
      'line-opacity': 0.9,
    },
  });
  map.addLayer({
    id: LAYER.outline,
    type: 'line',
    source: SRC.outline,
    layout: { 'line-join': 'round' },
    paint: {
      'line-color': MAP_COLORS.border,
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 14, 3.5],
    },
  });
  map.addLayer({
    id: LAYER.activeCasing,
    type: 'line',
    source: SRC.active,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 5, 14, 8] },
  });
  map.addLayer({
    id: LAYER.active,
    type: 'line',
    source: SRC.active,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': MAP_COLORS.ink, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2.4, 14, 3.5] },
  });

  map.addLayer({
    id: LAYER.kuLabelsMajor,
    type: 'symbol',
    source: SRC.kuPoints,
    maxzoom: ALL_KU_LABELS_ZOOM,
    filter: ['get', 'major'],
    layout: kuLabelLayout,
    paint: kuLabelPaint,
  });
  map.addLayer({
    id: LAYER.kuLabels,
    type: 'symbol',
    source: SRC.kuPoints,
    minzoom: ALL_KU_LABELS_ZOOM,
    layout: kuLabelLayout,
    paint: kuLabelPaint,
  });

  const name = ['get', 'name'] as ExpressionSpecification;
  const nameAndPop: ExpressionSpecification = [
    'format',
    name, {},
    '\n', {},
    ['get', 'popText'], { 'font-scale': 0.88, 'text-font': ['literal', FONT_REGULAR] },
  ];
  map.addLayer({
    id: LAYER.districtLabels,
    type: 'symbol',
    source: SRC.districtPoints,
    layout: {
      'text-field': [
        'step', ['zoom'],
        name,
        DISTRICT_DETAIL_ZOOM, ['case', ['get', 'compact'], name, nameAndPop],
        DISTRICT_DOT_ZOOM, ['format', '● ', { 'text-color': ['get', 'color'] }, name, {}],
      ],
      'text-font': FONT_BOLD,
      'text-size': ['interpolate', ['linear'], ['zoom'], 9, 10.5, 11.5, 11, 13, 13],
      'text-line-height': 1.2,
      'text-max-width': 12,
      // Beside the point rather than on it, so the k.ú. name under it stays readable.
      'text-variable-anchor': ['bottom', 'top', 'left', 'right'],
      'text-radial-offset': 0.9,
      // Many districts (compact): plain bold names, only the active one keeps its pill.
      'icon-image': [
        'step', ['zoom'],
        ['case', ['all', ['get', 'compact'], ['!', ['get', 'active']]], '', ['get', 'icon']],
        DISTRICT_DOT_ZOOM, '',
      ],
      'text-padding': 4,
      'icon-text-fit': 'both',
      'icon-text-fit-padding': [3, 7, 3, 7],
      'icon-padding': 2,
      'symbol-sort-key': ['-', 0, ['get', 'pop']],
      'symbol-z-order': 'source',
    },
    paint: {
      'text-color': MAP_COLORS.ink,
      'text-halo-color': MAP_COLORS.halo,
      'text-halo-width': 1.6,
    },
  });
}

/** The colour of the active district's pill border. */
export const ACTIVE_PILL_COLOR = MAP_COLORS.ink;
