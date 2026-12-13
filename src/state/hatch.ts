import { SHEET } from '../styles/sheet';
import { HUES, luminance, mixHex, PALETTE, rgbOf } from './colors';

/**
 * Districts are drawn like on a cadastral sheet: an ink hatch over a light tint of the
 * district colour. The hatch geometry tells palette hues apart even where tints look alike;
 * the two tiers of one hue differ in tint strength and stroke weight. Geometry is
 * renderer-agnostic so the same tiles serve SVG swatches in the UI and canvas-rendered fill
 * patterns on the map.
 */

/** Size of one seamlessly repeating hatch tile, in px. */
export const HATCH_TILE = 10;
/**
 * Number of distinct hatch patterns: one per palette colour, each hue with its own geometry. Ids
 * below HUES are the mid tier,
 * `id + HUES` the light tier of the same hue: the same geometry in finer strokes.
 */
export const HATCH_COUNT = 2 * HUES;

export type HatchShape =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; width: number; dash?: readonly number[] }
  | { kind: 'dot'; cx: number; cy: number; r: number };

const T = HATCH_TILE;
/** Lines are drawn 1 px past the tile edges so their ends never leave a gap at the seams. */
const LO = -1;
const HI = T + 1;
const THIN = 0.9;
/** Stroke widths and dot radii of the light tier relative to the mid tier. */
const LIGHT_WEIGHT = 0.65;

const line = (x1: number, y1: number, x2: number, y2: number, width = THIN, dash?: readonly number[]): HatchShape => ({
  kind: 'line', x1, y1, x2, y2, width, dash,
});

/**
 * Lines of slope ↗ (`x + y = c`) or ↘ (`x - y = c - T`) every `step` px, `step` dividing T,
 * clipped to the overdrawn tile. Every line starts at an x that is ≡ LO (mod step), so a dash
 * pattern whose period divides `step·√2` stays in phase across tiles.
 */
function diagonals(dir: 'up' | 'down', step: number, width = THIN, dash?: readonly number[]): HatchShape[] {
  const out: HatchShape[] = [];
  for (let c = 0; c <= 2 * T; c += step) {
    const xa = Math.max(LO, c - HI);
    const xb = Math.min(HI, c - LO);
    if (dir === 'up') out.push(line(xa, c - xa, xb, c - xb, width, dash));
    else out.push(line(xa, T - c + xa, xb, T - c + xb, width, dash));
  }
  return out;
}

const horizontals = (ys: readonly number[], width = THIN): HatchShape[] => ys.map((y) => line(LO, y, HI, y, width));
const verticals = (xs: readonly number[], width = THIN): HatchShape[] => xs.map((x) => line(x, LO, x, HI, width));

/** Dash and gap of the dashed diagonal: one period is 5·√2, so two fit the tile's diagonal. */
const DIAG_DASH: readonly number[] = [3 * Math.SQRT2, 2 * Math.SQRT2];

/** A plus sign of arm `arm` px centred at (x, y), well inside the tile. */
const plus = (x: number, y: number, arm: number, width: number): HatchShape[] => [
  line(x - arm, y, x + arm, y, width),
  line(x, y - arm, x, y + arm, width),
];

/** Zigzag between y = 3 and y = 7 with two teeth per tile; the end pieces continue into the neighbours. */
const zigzag: HatchShape[] = [
  line(LO, 5.4, 0, 7),
  line(0, 7, 2.5, 3),
  line(2.5, 3, 5, 7),
  line(5, 7, 7.5, 3),
  line(7.5, 3, 10, 7),
  line(10, 7, HI, 5.4),
];

/** The pattern of each hue, at mid-tier weight. */
const HUE_PATTERNS: readonly (readonly HatchShape[])[] = [
  diagonals('up', 5),
  diagonals('down', 5),
  horizontals([2.5, 7.5]),
  verticals([2.5, 7.5]),
  [...diagonals('up', 10), ...diagonals('down', 10)],
  [
    { kind: 'dot', cx: 2.5, cy: 2.5, r: 1 },
    { kind: 'dot', cx: 7.5, cy: 7.5, r: 1 },
  ],
  [...horizontals([5]), ...verticals([5])],
  diagonals('up', 10, THIN, DIAG_DASH),
  [line(0, 3, 5, 3, 1.4), line(5, 8, 10, 8, 1.4)],
  diagonals('down', 10, 1.8),
  [...plus(2.5, 2.5, 1.5, 1), ...plus(7.5, 7.5, 1.5, 1)],
  zigzag,
];

/** The same shapes with strokes and dots scaled by `k`; positions, and so the seams, stay. */
const weighted = (shapes: readonly HatchShape[], k: number): HatchShape[] =>
  shapes.map((s) => (s.kind === 'dot' ? { ...s, r: s.r * k } : { ...s, width: s.width * k }));

const PATTERNS: readonly (readonly HatchShape[])[] = [...HUE_PATTERNS, ...HUE_PATTERNS.map((p) => weighted(p, LIGHT_WEIGHT))];

/** Shapes of pattern `id` (0..HATCH_COUNT-1) inside one tile, in tile px. */
export function hatchShapes(id: number): readonly HatchShape[] {
  return PATTERNS[id]!;
}

export interface Hatch {
  /** Pattern id, 0..HATCH_COUNT-1. */
  id: number;
  /** #rrggbb background wash under the hatch. */
  tint: string;
}

/**
 * How far the tint moves from the district colour toward paper, per tier. Both stay pale washes
 * (ink on paper first); the light tier is paler still, which with its finer strokes keeps the
 * two tiers of a hue apart (about 1.3:1 in tint).
 */
const TINT_MIX = { mid: 0.62, light: 0.84 } as const;

/** HSL hue in degrees (0 for greys). */
function hueAngle(hex: string): number {
  const [r = 0, g = 0, b = 0] = rgbOf(hex);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

const PALETTE_HUES = PALETTE.slice(0, HUES).map(hueAngle);

/** The palette hue nearest in hue angle, so a custom colour close to a palette one gets its hatch. */
function nearestHue(hex: string): number {
  const h = hueAngle(hex);
  let best = 0;
  let bestDist = Infinity;
  PALETTE_HUES.forEach((p, i) => {
    const dist = Math.min(Math.abs(h - p), 360 - Math.abs(h - p));
    if (dist < bestDist) {
      best = i;
      bestDist = dist;
    }
  });
  return best;
}

/** Palette index of a colour: its own, or for a custom colour the tier of its nearest hue closer in luminance. */
function paletteIndex(hex: string): number {
  const own = PALETTE.indexOf(hex);
  if (own >= 0) return own;
  const hue = nearestHue(hex);
  const l = luminance(hex);
  const mid = luminance(PALETTE[hue]!);
  const light = luminance(PALETTE[hue + HUES]!);
  return Math.abs(l - light) < Math.abs(l - mid) ? hue + HUES : hue;
}

const hatchCache = new Map<string, Hatch>();

/**
 * Hatch of a district colour: the pattern of its palette hue (custom #rrggbb colours: the
 * nearest one) in the weight of its tier, over a tint whose strength also depends on the tier.
 */
export function hatchOf(color: string): Hatch {
  const key = color.toLowerCase();
  const hit = hatchCache.get(key);
  if (hit) return hit;
  const id = paletteIndex(key);
  const hatch: Hatch = { id, tint: mixHex(key, SHEET.paper, id < HUES ? TINT_MIX.mid : TINT_MIX.light) };
  hatchCache.set(key, hatch);
  return hatch;
}

const num = (n: number): string => String(Math.round(n * 1000) / 1000);
const attr = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** One hatch tile as a standalone SVG document with a transparent background. */
export function hatchSvg(id: number, ink: string): string {
  const body = hatchShapes(id)
    .map((s) =>
      s.kind === 'dot'
        ? `<circle cx="${num(s.cx)}" cy="${num(s.cy)}" r="${num(s.r)}" fill="${attr(ink)}"/>`
        : `<line x1="${num(s.x1)}" y1="${num(s.y1)}" x2="${num(s.x2)}" y2="${num(s.y2)}" stroke="${attr(ink)}" stroke-width="${num(s.width)}"` +
          (s.dash ? ` stroke-dasharray="${s.dash.map(num).join(' ')}"` : '') +
          '/>',
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}" viewBox="0 0 ${T} ${T}">${body}</svg>`;
}

const cssUrlCache = new Map<string, string>();

/**
 * The tile as a CSS `background-image` value (backgrounds repeat by default), to go over the
 * tint as background colour. Cached: the UI asks for the same few tiles on every render.
 */
export function hatchCssUrl(id: number, ink: string): string {
  const key = `${id} ${ink}`;
  let url = cssUrlCache.get(key);
  if (url === undefined) cssUrlCache.set(key, (url = `url("data:image/svg+xml,${encodeURIComponent(hatchSvg(id, ink))}")`));
  return url;
}
