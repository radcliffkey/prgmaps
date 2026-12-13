import { describe, expect, it } from 'vitest';
import type { StyleSpecification } from 'maplibre-gl';
import { restyleBasemap } from '../src/map/basemap';
import { INK, withAlpha } from '../src/map/ink';
import { scaleBar } from '../src/map/scaleBar';
import { luminance, mixHex } from '../src/state/colors';
import { SHEET } from '../src/styles/sheet';

describe('ink', () => {
  it('mixes two colours channel by channel', () => {
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mixHex('#000000', '#ff8040', 0.5)).toBe('#804020');
  });

  it('adds alpha as rgba()', () => {
    expect(withAlpha('#18181a', 0.6)).toBe('rgba(24, 24, 26, 0.6)');
  });

  it('keeps the underlay greys between paper and ink, areas lightest and street names darkest', () => {
    const order = [SHEET.paper, INK.underlayFill, INK.underlayEdge, INK.underlayLine, INK.underlayText, SHEET.ink].map(luminance);
    for (let i = 1; i < order.length; i++) expect(order[i]!).toBeLessThan(order[i - 1]!);
  });
});

describe('scaleBar', () => {
  it('picks the longest 1-2-5 distance that fits', () => {
    // 50 m/px, 140 px → at most 7 km → 5 km on 100 px.
    expect(scaleBar(50, 140)).toEqual({ metres: 5000, px: 100, half: '2,5', full: '5 km' });
    // 8 m/px → at most 1120 m → 1 km.
    expect(scaleBar(8, 140)).toMatchObject({ metres: 1000, px: 125, half: '0,5', full: '1 km' });
    // 3 m/px → at most 420 m → 200 m.
    expect(scaleBar(3, 140)).toMatchObject({ metres: 200, half: '100', full: '200 m' });
  });

  it('never exceeds the maximum width', () => {
    for (const mpp of [0.7, 1.3, 9.99, 14.3, 71, 140]) {
      const bar = scaleBar(mpp, 140);
      expect(bar.px).toBeLessThanOrEqual(140);
      expect(bar.px).toBeGreaterThan(140 / 5);
    }
  });
});

describe('restyleBasemap', () => {
  const style: StyleSpecification = {
    version: 8,
    sprite: 'https://example.invalid/sprite',
    sources: { openmaptiles: { type: 'vector', url: 'https://example.invalid/tiles' } },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': 'rgb(242,243,240)' } },
      { id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', paint: { 'fill-color': '#c2c8ca' } },
      { id: 'building', type: 'fill', source: 'openmaptiles', 'source-layer': 'building', paint: { 'fill-color': '#eaeae5', 'fill-outline-color': '#dbdbda' } },
      { id: 'park', type: 'fill', source: 'openmaptiles', 'source-layer': 'park', paint: { 'fill-color': '#e6e9e5', 'fill-opacity': 0.5 } },
      { id: 'highway_major_casing', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', paint: { 'line-color': '#d5d5d5', 'line-width': 3 } },
      { id: 'highway_major_inner', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', paint: { 'line-color': '#fff' } },
      {
        id: 'highway-name-major',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'transportation_name',
        layout: { 'text-field': '{name}', 'icon-image': 'dot', 'symbol-placement': 'line' },
        paint: { 'text-color': '#666' },
      },
      { id: 'highway-shield-non-us', type: 'symbol', source: 'openmaptiles', 'source-layer': 'transportation_name', layout: { 'text-field': '{ref}' } },
      { id: 'airport', type: 'symbol', source: 'openmaptiles', 'source-layer': 'aerodrome_label', layout: { 'icon-image': 'airport_11' } },
      { id: 'label_city', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place' },
      { id: 'boundary_2', type: 'line', source: 'openmaptiles', 'source-layer': 'boundary' },
    ],
  };
  const out = restyleBasemap(style);
  const layer = (id: string) => out.layers.find((l) => l.id === id) as { paint?: Record<string, unknown>; layout?: Record<string, unknown> } | undefined;

  it('drops water, places, boundaries, shields and bare icons', () => {
    expect(out.layers.map((l) => l.id)).toEqual(['background', 'building', 'park', 'highway_major_casing', 'highway_major_inner', 'highway-name-major']);
  });

  it('recolours everything into paper and faint greys, keeping the rest of the paint', () => {
    expect(layer('background')?.paint).toEqual({ 'background-color': SHEET.paper });
    expect(layer('building')?.paint).toEqual({ 'fill-color': INK.underlayFill, 'fill-outline-color': INK.underlayEdge });
    expect(layer('park')?.paint).toEqual({ 'fill-color': INK.underlayFill, 'fill-opacity': 0.5 });
    expect(layer('highway_major_casing')?.paint).toEqual({ 'line-color': INK.underlayLine, 'line-width': 3 });
    expect(layer('highway_major_inner')?.paint).toEqual({ 'line-color': SHEET.paper });
    expect(layer('highway-name-major')?.paint).toMatchObject({ 'text-color': INK.underlayText, 'text-halo-color': SHEET.paper });
  });

  it('leaves names without their icons, and so needs no sprite', () => {
    expect(layer('highway-name-major')?.layout).toEqual({ 'text-field': '{name}', 'symbol-placement': 'line' });
    expect(out.sprite).toBeUndefined();
  });

  it('does not modify its input', () => {
    expect(style.layers).toHaveLength(11);
    expect(style.sprite).toBeDefined();
    expect((style.layers[0] as { paint: Record<string, unknown> }).paint['background-color']).toBe('rgb(242,243,240)');
  });
});
