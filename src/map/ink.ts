import { mixHex, rgbOf } from '../state/colors';
import { SHEET } from '../styles/sheet';

/** A `#rrggbb` colour with an alpha, as a CSS `rgba()` string (MapLibre and canvas accept both). */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = rgbOf(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Every colour the map draws with, derived from the sheet colours so the map and the panel
 * cannot drift apart. Greys of the basemap underlay are ink thinned into paper.
 */
export const INK = {
  paper: SHEET.paper,
  ink: SHEET.ink,
  red: SHEET.red,
  blue: SHEET.blue,
  muted: SHEET.muted,
  /** Hatch strokes of an ordinary district: ink at 60 % so the tint shows between them. */
  hatch: withAlpha(SHEET.ink, 0.6),
  kuLine: withAlpha(SHEET.ink, 0.75),
  halo: withAlpha(SHEET.paper, 0.95),
  /** Water: blue ink outline over a pale blue wash. */
  water: mixHex(SHEET.blue, SHEET.paper, 0.85),
  graticule: withAlpha(SHEET.blue, 0.3),
  /**
   * Basemap underlay: nothing in it may be louder than our 0.5 px k.ú. lines, yet streets and
   * their names must still read through the thinned tints and hatches of assigned districts.
   */
  underlayFill: mixHex(SHEET.ink, SHEET.paper, 0.93),
  underlayLine: mixHex(SHEET.ink, SHEET.paper, 0.74),
  /** Edges of areas (buildings): fainter than streets so blocks do not turn into texture. */
  underlayEdge: mixHex(SHEET.ink, SHEET.paper, 0.85),
  underlayText: mixHex(SHEET.muted, SHEET.paper, 0.1),
} as const;
