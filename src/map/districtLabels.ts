import { merge } from 'topojson-client';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { Feature, FeatureCollection, MultiPolygon, Point } from 'geojson';
import type { Dataset } from '../data/dataset';
import { labelPoint, type LngLat } from '../geo/geometry';
import { districtNumber, type PlanStats } from '../state/selectors';
import type { AppState, KuCode } from '../state/types';
import { formatPeopleShort } from '../ui/format';
import { BADGE_FONT_FAMILY } from './fonts';
import { INK } from './ink';

const PIXEL_RATIO = 2;
/** Badge circle radius and stroke, in CSS px; the image keeps a 1 px margin around them. */
const RADIUS = 10;
const STROKE = 1.4;
const SIZE = 2 * RADIUS + 4;
/** With more districts than this, labels are bare number badges (the legend has the names), except the active one. */
const COMPACT_ABOVE = 20;
const BADGE_PREFIX = 'badge-';

/** Numbered circle of a district label: paper with an ink ring, or red with a paper number for the active district. */
function badgeImage(n: number, active: boolean): ImageData {
  const px = SIZE * PIXEL_RATIO;
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(PIXEL_RATIO, PIXEL_RATIO);
  const c = SIZE / 2;
  ctx.beginPath();
  ctx.arc(c, c, RADIUS, 0, 2 * Math.PI);
  ctx.fillStyle = active ? INK.red : INK.paper;
  ctx.fill();
  ctx.lineWidth = STROKE;
  ctx.strokeStyle = active ? INK.red : INK.ink;
  ctx.stroke();
  const text = String(n);
  const fontSize = text.length > 2 ? 9 : 12;
  ctx.font = `600 ${fontSize}px ${BADGE_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = active ? INK.paper : INK.ink;
  ctx.fillText(text, c, c + fontSize * 0.36);
  return ctx.getImageData(0, 0, px, px);
}

/** Image id of a badge: by number, and whether it is the active district's. */
const badgeId = (n: number, active: boolean): string => `${BADGE_PREFIX}${n}${active ? '-a' : ''}`;

export type BadgeImages = Map<string, { n: number; active: boolean }>;

/** Adds the missing badge images; call before the labels that use them are set. */
export function addBadgeImages(map: MapLibreMap, wanted: BadgeImages): void {
  for (const [id, { n, active }] of wanted) {
    if (!map.hasImage(id)) map.addImage(id, badgeImage(n, active), { pixelRatio: PIXEL_RATIO });
  }
}

const BADGE_ID = new RegExp(`^${BADGE_PREFIX}(\\d+)(-a)?$`);

/**
 * Draws every badge image in the style again, for when their font has arrived after they were
 * first drawn: also those no longer shown, which come back as they are when their number does.
 */
export function redrawBadgeImages(map: MapLibreMap): void {
  for (const id of map.listImages()) {
    const m = BADGE_ID.exec(id);
    if (m) map.updateImage(id, badgeImage(Number(m[1]), m[2] !== undefined));
  }
}

/** Removes the badge images not in `wanted`; call after the labels no longer use them. */
export function removeOtherBadgeImages(map: MapLibreMap, wanted: BadgeImages): void {
  for (const id of map.listImages()) {
    if (id.startsWith(BADGE_PREFIX) && !wanted.has(id)) map.removeImage(id);
  }
}

const membershipKey = (codes: readonly KuCode[]): string => [...codes].sort().join(',');

/**
 * Merged geometry and label point of a set of k.ú., cached by membership. The cache only keeps
 * the entries used by the last plan (`prune`).
 */
export class DistrictShapes {
  private shapes = new Map<string, { geometry: MultiPolygon; label?: LngLat }>();
  private used = new Set<string>();

  constructor(private readonly data: Dataset) {}

  private entry(codes: readonly KuCode[]): { geometry: MultiPolygon; label?: LngLat } {
    const key = membershipKey(codes);
    this.used.add(key);
    let hit = this.shapes.get(key);
    if (!hit) {
      const geoms = codes.map((c) => this.data.topology.objects.ku.geometries[this.data.index.get(c)!]!);
      hit = { geometry: merge(this.data.topology, geoms) };
      this.shapes.set(key, hit);
    }
    return hit;
  }

  geometry(codes: readonly KuCode[]): MultiPolygon {
    return this.entry(codes).geometry;
  }

  labelPoint(codes: readonly KuCode[]): LngLat {
    const e = this.entry(codes);
    return (e.label ??= labelPoint(e.geometry));
  }

  /** Forgets every shape not asked for since the previous prune. */
  prune(): void {
    for (const key of this.shapes.keys()) if (!this.used.has(key)) this.shapes.delete(key);
    this.used.clear();
  }
}

/**
 * Label features for the non-empty districts, and the badge images they use. A district made of
 * a single k.ú. of the same name gets no label: the k.ú. label already says it.
 */
export function districtLabels(
  data: Dataset,
  shapes: DistrictShapes,
  state: AppState,
  stats: PlanStats,
): { labels: FeatureCollection<Point>; images: BadgeImages } {
  const features: Feature<Point>[] = [];
  const images: BadgeImages = new Map();
  const compact = stats.nonEmptyCount > COMPACT_ABOVE;
  for (const d of state.plan.districts) {
    const s = stats.byDistrict.get(d.id);
    if (!s || s.kuCount === 0) continue;
    if (s.kuCount === 1 && data.kus[data.index.get(s.codes[0]!)!]!.nazev === d.name) continue;
    const active = d.id === state.activeId;
    const n = districtNumber(state.plan, d.id);
    const icon = badgeId(n, active);
    images.set(icon, { n, active });
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: shapes.labelPoint(s.codes) },
      properties: {
        // Upper-cased here rather than with text-transform, which would also shout the population line.
        name: d.name.toLocaleUpperCase('cs'),
        popText: formatPeopleShort(s.pop),
        pop: s.pop,
        icon,
        compact,
        active,
      },
    });
  }
  return { labels: { type: 'FeatureCollection', features }, images };
}
