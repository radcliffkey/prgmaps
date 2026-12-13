import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { INK } from './ink';

/**
 * Basemap layers that would compete with our own labels and borders. Water goes too: our
 * river layers draw the same polygons in blue ink and stay when the basemap is hidden.
 */
const DROPPED_SOURCE_LAYERS = new Set(['place', 'boundary', 'water', 'waterway', 'water_name']);
const DROPPED_LAYER_IDS = /shield/;
/** Lines drawn in paper: the light core of a cased road, the gaps of a dashed railway. */
const PAPER_LINE_IDS = /inner|dashline|pier/;

/**
 * The basemap recoloured as a faint grey underlay on the paper sheet: one grey for areas, a
 * slightly darker one for their edges, a darker one again for road and rail edges, paper for
 * the cores, and quiet street names. Widths, filters and zoom ranges stay as the style has them.
 * Icons go, and with them the sprite, which MapLibre would otherwise fetch on every start.
 */
export function restyleBasemap(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.flatMap((layer): LayerSpecification[] => {
    const sourceLayer = 'source-layer' in layer ? layer['source-layer'] : undefined;
    if ((sourceLayer && DROPPED_SOURCE_LAYERS.has(sourceLayer)) || DROPPED_LAYER_IDS.test(layer.id)) return [];
    switch (layer.type) {
      case 'background':
        return [{ ...layer, paint: { ...layer.paint, 'background-color': INK.paper } }];
      case 'fill':
        return [
          {
            ...layer,
            paint: {
              ...layer.paint,
              'fill-color': INK.underlayFill,
              ...(layer.paint && 'fill-outline-color' in layer.paint ? { 'fill-outline-color': INK.underlayEdge } : {}),
            },
          },
        ];
      case 'line':
        return [{ ...layer, paint: { ...layer.paint, 'line-color': PAPER_LINE_IDS.test(layer.id) ? INK.paper : INK.underlayLine } }];
      case 'symbol': {
        // Names only: without their icons the style needs no sprite.
        const { 'icon-image': _icon, ...layout } = layer.layout ?? {};
        if (!('text-field' in layout)) return [];
        return [
          {
            ...layer,
            layout,
            paint: {
              ...layer.paint,
              'text-color': INK.underlayText,
              'text-halo-color': INK.paper,
              'text-halo-width': 1,
              'text-halo-blur': 0,
            },
          },
        ];
      }
      default:
        return [layer];
    }
  });
  const { sprite: _sprite, ...rest } = style;
  return { ...rest, layers };
}
