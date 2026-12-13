import type { DistrictId, Geo, Plan } from './types';

/**
 * 24 district colours: 12 hues in two tiers designed in OKLCH (mid L 0.70 / C 0.125,
 * light L 0.84 / C 0.085), ordered so consecutive picks differ strongly in hue.
 * `PALETTE[i]` and `PALETTE[i + 12]` are the two tiers of one hue.
 * All of them keep dark text readable.
 */
export const PALETTE: readonly string[] = [
  '#67a1eb', '#d9884d', '#69b36c', '#ca81c3', '#1fb3b9', '#c29733',
  '#e17d7e', '#32acdd', '#32b792', '#a48ee4', '#9ca743', '#da7ca2',
  '#a5ceff', '#f7bc95', '#a8daa9', '#ebb7e5', '#84dce0', '#e4c78a',
  '#fdb5b4', '#8fd5f8', '#91ddc2', '#cec0fd', '#c8d291', '#f8b4cd',
];

/** Number of palette hues: each comes in a mid and a light tier. */
export const HUES = PALETTE.length / 2;

/** Neighbouring districts get colours at least this far apart in OKLab (unless the palette runs out). */
export const MIN_NEIGHBOR_DISTANCE = 0.12;

export const isHexColor = (value: string): boolean => /^#[0-9a-f]{6}$/i.test(value);

/** The 0–255 channels of a #rrggbb colour. */
export const rgbOf = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/** `#rrggbb` that is `t` of the way from `from` to `to` (0 = from, 1 = to). */
export function mixHex(from: string, to: string, t: number): string {
  const b = rgbOf(to);
  return (
    '#' +
    rgbOf(from)
      .map((c, i) => Math.round(c + (b[i]! - c) * t).toString(16).padStart(2, '0'))
      .join('')
  );
}

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex).map(toLinear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** District id → colour. */
export const colorOf = (plan: Plan): Map<DistrictId, string> => new Map(plan.districts.map((d) => [d.id, d.color]));

type Lab = [number, number, number];
const labCache = new Map<string, Lab>();

function toLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** OKLab coordinates of a #rrggbb colour. */
function oklab(hex: string): Lab {
  const key = hex.toLowerCase();
  const hit = labCache.get(key);
  if (hit) return hit;
  const [r, g, b] = rgbOf(key).map(toLinear) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lab: Lab = [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
  labCache.set(key, lab);
  return lab;
}

/** Euclidean distance in OKLab (0 = identical, black–white = 1). */
export function colorDistance(a: string, b: string): number {
  const [l1, a1, b1] = oklab(a);
  const [l2, a2, b2] = oklab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** Palette hue (both tiers count as one), or the colour itself for custom colours. */
function hueOf(color: string): string {
  const i = PALETTE.indexOf(color.toLowerCase());
  return i < 0 ? color.toLowerCase() : `hue${i % HUES}`;
}

/** How well two colours tell neighbours apart: 0 for the same palette hue, else their OKLab distance. */
export function separation(a: string, b: string): number {
  return hueOf(a) === hueOf(b) ? 0 : colorDistance(a, b);
}

const minSeparation = (color: string, neighbors: readonly string[]): number =>
  neighbors.reduce((m, n) => Math.min(m, separation(color, n)), Infinity);

/**
 * The palette colour for a district next to `neighbors`: among the colours at least
 * MIN_NEIGHBOR_DISTANCE from all of them (and of a different hue), the least used one
 * (palette order breaks ties); when there is none, the one that is farthest from its nearest neighbour.
 */
function chooseColor(neighbors: readonly string[], counts: ReadonlyMap<string, number>): string {
  const ok = PALETTE.filter((c) => minSeparation(c, neighbors) >= MIN_NEIGHBOR_DISTANCE);
  let best: string | undefined;
  if (ok.length > 0) {
    for (const c of ok) if (best === undefined || (counts.get(c) ?? 0) < (counts.get(best) ?? 0)) best = c;
  } else {
    for (const c of PALETTE) if (best === undefined || minSeparation(c, neighbors) > minSeparation(best, neighbors)) best = c;
  }
  return best!;
}

function usage(colors: Iterable<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of colors) counts.set(c, (counts.get(c) ?? 0) + 1);
  return counts;
}

/** Colour for a new district starting at `nearKu`: keeps away from the colours of districts around it. */
export function pickColor(plan: Plan, geo: Geo, nearKu?: string): string {
  const around: string[] = [];
  const idx = nearKu === undefined ? undefined : geo.index.get(nearKu);
  if (idx !== undefined) {
    const colors = colorOf(plan);
    for (const n of [idx, ...(geo.neighbors[idx] ?? [])]) {
      const owner = plan.assign[geo.kus[n]!.kod];
      const color = owner === undefined ? undefined : colors.get(owner);
      if (color) around.push(color);
    }
  }
  return chooseColor(around, usage(plan.districts.map((d) => d.color)));
}

/** District adjacency: districts owning neighbouring k.ú. */
export function districtAdjacency(plan: Plan, geo: Geo): Map<DistrictId, Set<DistrictId>> {
  const adj = new Map<DistrictId, Set<DistrictId>>(plan.districts.map((d) => [d.id, new Set()]));
  geo.kus.forEach((ku, i) => {
    const a = plan.assign[ku.kod];
    if (a === undefined) return;
    for (const n of geo.neighbors[i] ?? []) {
      const b = plan.assign[geo.kus[n]!.kod];
      if (b !== undefined && b !== a) {
        adj.get(a)?.add(b);
        adj.get(b)?.add(a);
      }
    }
  });
  return adj;
}

/**
 * Recolours all districts so that neighbours are easy to tell apart and colours are spread
 * evenly. Districts are coloured in DSatur order: the one with the most differently coloured
 * neighbours first, then the one with more neighbours.
 */
export function colorizeAll(plan: Plan, geo: Geo): Plan {
  const adj = districtAdjacency(plan, geo);
  const assigned = new Map<DistrictId, string>();
  const counts = new Map<string, number>();
  const pending = new Set(plan.districts.map((d) => d.id));
  const neighborColors = (id: DistrictId): string[] =>
    [...(adj.get(id) ?? [])].flatMap((n) => assigned.get(n) ?? []);

  while (pending.size > 0) {
    let next: DistrictId | undefined;
    let bestSat = -1;
    let bestDeg = -1;
    for (const id of pending) {
      const sat = new Set(neighborColors(id)).size;
      const deg = adj.get(id)?.size ?? 0;
      if (sat > bestSat || (sat === bestSat && deg > bestDeg)) {
        next = id;
        bestSat = sat;
        bestDeg = deg;
      }
    }
    const id = next!;
    pending.delete(id);
    const color = chooseColor(neighborColors(id), counts);
    assigned.set(id, color);
    counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  return { ...plan, districts: plan.districts.map((d) => ({ ...d, color: assigned.get(d.id) ?? d.color })) };
}
