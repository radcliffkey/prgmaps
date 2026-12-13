import { feature } from 'topojson-client';
import type { ExpressionSpecification, Map as MapLibreMap, SymbolLayerSpecification } from 'maplibre-gl';
import type { Feature, FeatureCollection, MultiPolygon, Point, Polygon } from 'geojson';
import type { Dataset } from '../data/dataset';
import type { KuProps } from '../data/types';
import type { Bbox } from '../geo/geometry';
import { graticuleLines } from '../geo/graticule';
import { HATCH_COUNT } from '../state/hatch';
import { formatPeopleShort } from '../ui/format';
import { addHatchImages, hatchImageId } from './hatchImages';
import { INK } from './ink';

export const SRC = {
  ku: 'ku',
  kuPoints: 'ku-points',
  borders: 'district-borders',
  outline: 'prague-outline',
  active: 'active-outline',
  districtPoints: 'district-points',
  mc: 'mc',
  graticule: 'graticule',
} as const;

/** The vector source of the OpenFreeMap basemap; its water polygons become our river. */
const BASEMAP_SOURCE = 'openmaptiles';

export const LAYER = {
  graticule: 'graticule-line',
  /** The tint of every k.ú. (paper when unassigned); also the layer that pointer events are queried on. */
  fill: 'ku-fill',
  water: 'river-fill',
  waterLine: 'river-line',
  line: 'ku-line',
  hoverFill: 'ku-hover-fill',
  flash: 'ku-flash',
  mc: 'mc-line',
  borders: 'district-borders',
  outline: 'prague-outline',
  outlineCore: 'prague-outline-core',
  /** The red hatch of the active district, drawn from its merged outline. */
  activeHatch: 'active-hatch',
  active: 'active-outline',
  hoverLine: 'ku-hover-line',
  kuLabelsMajor: 'ku-labels-major',
  kuLabels: 'ku-labels',
  districtNames: 'district-names',
  districtBadges: 'district-badges',
} as const;

/** The ink hatch layer of pattern `id` (see addLayers). */
const hatchLayerId = (id: number): string => `ku-hatch-${id}`;
const HATCH_IDS: readonly number[] = [...Array(HATCH_COUNT).keys()];

export const OWN_LAYERS: ReadonlySet<string> = new Set([...Object.values(LAYER), ...HATCH_IDS.map(hatchLayerId)]);

export const EMPTY_FC: FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Zoom from which k.ú. labels also show the population (layout zooms are evaluated per integer tile zoom). */
const DETAIL_ZOOM = 12;
/** Below this zoom only the most populous k.ú. are labelled. */
const ALL_KU_LABELS_ZOOM = 9.8;
const MAJOR_KU_COUNT = 20;
/** District labels: name only below this zoom, name + population above. */
const DISTRICT_DETAIL_ZOOM = 11.5;
/** From this zoom district labels shrink to a small badge with the name beside it (the k.ú. labels take over). */
const DISTRICT_DOT_ZOOM = 12.3;

/**
 * Distance of a district name from the centre of its badge, in ems: below it, and beside the
 * small one. With the padding, just enough for the name to clear the badge's collision box
 * (RADIUS in districtLabels.ts).
 */
const NAME_OFFSET = 1.35;
const NAME_OFFSET_DOT = 1;
const NAME_PADDING = 2;

const FONT_REGULAR = ['Noto Sans Regular'];
/** Size of a population line relative to the name above it. */
const POP_SCALE = 0.92;
const FONT_BOLD = ['Noto Sans Bold'];

const state = (key: string): ExpressionSpecification => ['boolean', ['feature-state', key], false];

type KuPolygons = FeatureCollection<Polygon | MultiPolygon, KuProps>;

/** The k.ú. polygons with their index as feature id (feature-state is keyed by it). */
function kuPolygons(data: Dataset): KuPolygons {
  const polygons = feature(data.topology, data.topology.objects.ku);
  return {
    type: 'FeatureCollection',
    features: polygons.features.map((f, i) => ({ ...f, id: i }) as Feature<Polygon | MultiPolygon, KuProps>),
  };
}

/** First basemap symbol layer: our fills go right below it, over roads and buildings. */
function firstSymbolLayer(map: MapLibreMap): string | undefined {
  return map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
}

/** First layer above the background: the graticule goes below everything but the paper. */
function firstNonBackgroundLayer(map: MapLibreMap): string | undefined {
  return map.getStyle().layers.find((l) => l.type !== 'background')?.id;
}

/**
 * Opacities of the k.ú. tint and hatches. On the bare sheet unassigned k.ú. are blank paper
 * over the graticule. With the basemap underlay they are clear, and assigned ones get a thinner
 * tint and hatch, so streets and their names read through every district while the patterns
 * still tell districts apart.
 */
function tintOpacity(underlay: boolean): ExpressionSpecification {
  return [
    'case',
    state('assigned'), ['case', state('dimmed'), underlay ? 0.3 : 0.55, underlay ? 0.45 : 1],
    underlay ? 0 : 1,
  ];
}

/**
 * Opacity of ink hatch layer `id`: zero for every k.ú. whose feature-state names another
 * pattern. The active district keeps its ink hatch under the red one, which covers it line for
 * line (same pattern, same tile grid): its red hatch comes from another source and lands a few
 * frames later, and in between a newly added k.ú. shows its ink hatch rather than bare tint.
 */
function hatchOpacity(id: number, underlay: boolean): ExpressionSpecification {
  const own: ExpressionSpecification = ['case', state('dimmed'), underlay ? 0.25 : 0.4, underlay ? 0.5 : 1];
  return ['case', ['==', ['feature-state', 'hatch'], id], own, 0];
}

const activeHatchOpacity = (underlay: boolean): number => (underlay ? 0.7 : 1);

/** Adapts the fills to whether the basemap is shown under them. */
export function setUnderlay(map: MapLibreMap, on: boolean): void {
  map.setPaintProperty(LAYER.fill, 'fill-opacity', tintOpacity(on));
  for (const id of HATCH_IDS) map.setPaintProperty(hatchLayerId(id), 'fill-opacity', hatchOpacity(id, on));
  map.setPaintProperty(LAYER.activeHatch, 'fill-opacity', activeHatchOpacity(on));
}

const kuLabelLayout: SymbolLayerSpecification['layout'] = {
  'text-field': [
    'step', ['zoom'],
    ['get', 'nazev'],
    DETAIL_ZOOM,
    ['format', ['get', 'nazev'], {}, '\n', {}, ['get', 'popText'], { 'font-scale': POP_SCALE }],
  ],
  'text-font': FONT_REGULAR,
  'text-size': ['interpolate', ['linear'], ['zoom'], 10, 10, 12, 11.5, 14, 13],
  'text-line-height': 1.15,
  'text-max-width': 8,
  'text-padding': 3,
  'symbol-sort-key': ['-', 0, ['get', 'pop']],
};

const kuLabelPaint: SymbolLayerSpecification['paint'] = {
  'text-color': ['interpolate', ['linear'], ['zoom'], 10, INK.muted, 12, INK.ink],
  'text-halo-color': INK.halo,
  'text-halo-width': 1.4,
};

/** Line width growing from `at10` px at zoom 10 to `at14` px at zoom 14. */
const width = (at10: number, at14: number): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], 10, at10, 14, at14];

/**
 * Adds our sources and layers: the graticule right above the paper; tint, hatches and river
 * below the basemap's first symbol layer; lines and labels on top. The sources that depend on
 * the plan start empty (sync.ts fills them).
 */
export function addLayers(map: MapLibreMap, data: Dataset): void {
  addHatchImages(map);
  map.addSource(SRC.ku, { type: 'geojson', data: kuPolygons(data) });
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

  const max = map.getMaxBounds();
  const extent: Bbox = max ? [max.getWest(), max.getSouth(), max.getEast(), max.getNorth()] : data.bounds;
  map.addSource(SRC.graticule, { type: 'geojson', data: graticuleLines(extent) });
  map.addLayer(
    {
      id: LAYER.graticule,
      type: 'line',
      source: SRC.graticule,
      paint: { 'line-color': INK.graticule, 'line-width': 0.6 },
    },
    firstNonBackgroundLayer(map),
  );

  const anchor = firstSymbolLayer(map);
  map.addLayer(
    {
      id: LAYER.fill,
      type: 'fill',
      source: SRC.ku,
      paint: {
        'fill-color': ['coalesce', ['feature-state', 'tint'], INK.paper],
        'fill-opacity': tintOpacity(false),
        'fill-antialias': false,
      },
    },
    anchor,
  );
  // fill-pattern cannot read feature-state, but fill-opacity can: one layer per pattern image,
  // each showing only the k.ú. whose feature-state `hatch` names it, so a new assignment changes
  // tint and hatch in the same frame without touching the source. Having the same source and no
  // filter or layout, all these fills share one bucket per tile with the tint. MapLibre draws
  // each of them over the whole city every frame, so the active district's red hatch is not a
  // second set of them but one fill on its small merged outline, which sync.ts re-sets anyway.
  for (const id of HATCH_IDS) {
    map.addLayer(
      {
        id: hatchLayerId(id),
        type: 'fill',
        source: SRC.ku,
        paint: {
          'fill-pattern': hatchImageId(id, false),
          'fill-opacity': hatchOpacity(id, false),
          'fill-antialias': false,
        },
      },
      anchor,
    );
  }
  map.addLayer(
    {
      id: LAYER.activeHatch,
      type: 'fill',
      source: SRC.active,
      paint: {
        'fill-pattern': ['get', 'pattern'],
        'fill-opacity': activeHatchOpacity(false),
        'fill-antialias': false,
      },
    },
    anchor,
  );
  if (map.getSource(BASEMAP_SOURCE)) {
    // The basemap's water polygons redrawn as blue ink; independent of the basemap toggle.
    const waterFilter: ExpressionSpecification = [
      'all',
      ['match', ['geometry-type'], ['MultiPolygon', 'Polygon'], true, false],
      ['!=', ['get', 'brunnel'], 'tunnel'],
    ];
    map.addLayer(
      { id: LAYER.water, type: 'fill', source: BASEMAP_SOURCE, 'source-layer': 'water', filter: waterFilter, paint: { 'fill-color': INK.water } },
      anchor,
    );
    map.addLayer(
      {
        id: LAYER.waterLine,
        type: 'line',
        source: BASEMAP_SOURCE,
        'source-layer': 'water',
        filter: waterFilter,
        layout: { 'line-join': 'round' },
        paint: { 'line-color': INK.blue, 'line-width': width(0.9, 1.4) },
      },
      anchor,
    );
  }

  map.addLayer({
    id: LAYER.line,
    type: 'line',
    source: SRC.ku,
    paint: { 'line-color': INK.kuLine, 'line-width': width(0.5, 0.9) },
  });
  map.addLayer({
    id: LAYER.hoverFill,
    type: 'fill',
    source: SRC.ku,
    paint: {
      'fill-color': INK.red,
      'fill-opacity': ['case', state('hover'), 0.1, 0],
      'fill-antialias': false,
    },
  });
  map.addLayer({
    id: LAYER.flash,
    type: 'line',
    source: SRC.ku,
    layout: { 'line-join': 'round' },
    paint: {
      'line-color': INK.blue,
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
      'line-color': INK.blue,
      'line-width': width(1.2, 2),
      'line-dasharray': [3, 2],
      'line-opacity': 0.9,
    },
  });
  map.addLayer({
    id: LAYER.borders,
    type: 'line',
    source: SRC.borders,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': INK.ink, 'line-width': width(1.7, 2.6) },
  });
  // The city boundary as a double line: a thick ink stroke with a paper stroke down its middle.
  map.addLayer({
    id: LAYER.outline,
    type: 'line',
    source: SRC.outline,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': INK.ink, 'line-width': width(4.2, 5.6) },
  });
  map.addLayer({
    id: LAYER.outlineCore,
    type: 'line',
    source: SRC.outline,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': INK.paper, 'line-width': width(1.6, 2.2) },
  });
  map.addLayer({
    id: LAYER.active,
    type: 'line',
    source: SRC.active,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': INK.red, 'line-width': width(3, 4) },
  });
  map.addLayer({
    id: LAYER.hoverLine,
    type: 'line',
    source: SRC.ku,
    layout: { 'line-join': 'round' },
    paint: {
      'line-color': INK.red,
      'line-width': 1.4,
      'line-dasharray': [3, 1.8],
      'line-opacity': ['case', state('hover'), 1, 0],
    },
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
    // In ink, not muted: a halo cannot grow past ~1.5 px at this size, so the hatch lines come
    // close to the small digits and only full contrast keeps them readable.
    ['get', 'popText'], { 'font-scale': POP_SCALE, 'text-font': ['literal', FONT_REGULAR], 'text-color': INK.ink },
  ];
  // Names in a layer under the badges: MapLibre places upper layers first, so every badge gets
  // its place before any name does and a name that does not fit gives way, never a badge. The
  // name starts clear of its own badge's collision box, which it would otherwise run into.
  map.addLayer({
    id: LAYER.districtNames,
    type: 'symbol',
    source: SRC.districtPoints,
    layout: {
      // With many districts (compact) the population line is left out: the names need the room.
      'text-field': [
        'step', ['zoom'],
        name,
        DISTRICT_DETAIL_ZOOM, ['case', ['get', 'compact'], name, nameAndPop],
        DISTRICT_DOT_ZOOM, name,
      ],
      'text-font': FONT_BOLD,
      'text-size': ['interpolate', ['linear'], ['zoom'], 9, 10.5, 11.5, 11.5, 13, 12.5],
      'text-letter-spacing': 0.06,
      'text-line-height': 1.2,
      'text-max-width': 12,
      // Name under the badge; in the zoomed-in mode beside the smaller badge.
      'text-anchor': ['step', ['zoom'], 'top', DISTRICT_DOT_ZOOM, 'left'],
      'text-offset': ['step', ['zoom'], ['literal', [0, NAME_OFFSET]], DISTRICT_DOT_ZOOM, ['literal', [NAME_OFFSET_DOT, 0]]],
      'text-padding': NAME_PADDING,
      'symbol-sort-key': ['-', 0, ['get', 'pop']],
      'symbol-z-order': 'source',
    },
    paint: {
      'text-color': ['case', ['get', 'active'], INK.red, INK.ink],
      'text-halo-color': INK.paper,
      'text-halo-width': 2,
    },
  });
  map.addLayer({
    id: LAYER.districtBadges,
    type: 'symbol',
    source: SRC.districtPoints,
    layout: {
      'icon-image': ['get', 'icon'],
      'icon-size': ['step', ['zoom'], 1, DISTRICT_DOT_ZOOM, 0.75],
      'icon-padding': 0,
      'symbol-sort-key': ['-', 0, ['get', 'pop']],
      'symbol-z-order': 'source',
    },
  });
}
