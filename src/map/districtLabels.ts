import { merge } from 'topojson-client';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { Feature, FeatureCollection, MultiPolygon, Point } from 'geojson';
import type { Dataset } from '../data/dataset';
import { labelPoint, type LngLat } from '../geo/geometry';
import type { PlanStats } from '../state/selectors';
import type { AppState, KuCode } from '../state/types';
import { formatPeopleShort } from '../ui/format';
import { canvasImage, PIXEL_RATIO } from './canvasImage';
import { BADGE_FONT_FAMILY } from './fonts';
import { INK } from './ink';

/** Badge circle radius and stroke, in CSS px; the image keeps a 1 px margin around them. */
const RADIUS = 10;
const STROKE = 1.4;
const SIZE = 2 * RADIUS + 4;
/** With more districts than this, labels leave out the population line. */
const COMPACT_ABOVE = 20;
const BADGE_PREFIX = 'badge-';

/** Numbered circle of a district label: paper with an ink ring, or red with a paper number for the active district. */
function badgeImage(n: number, active: boolean): ImageData {
  return canvasImage(SIZE, (ctx) => {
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
  });
}

/** Image id of a badge: by number, and whether it is the active district's. */
const badgeId = (n: number, active: boolean): string => `${BADGE_PREFIX}${n}${active ? '-a' : ''}`;
const BADGE_ID = new RegExp(`^${BADGE_PREFIX}(\\d+)(-a)?$`);

/** The image a badge id names, null for any other image id. */
function badgeImageOf(id: string): ImageData | null {
  const m = BADGE_ID.exec(id);
  return m ? badgeImage(Number(m[1]), m[2] !== undefined) : null;
}

/** Ids of badge images. */
export type BadgeImages = ReadonlySet<string>;

/** Adds the missing badge images; call before the labels that use them are set. */
export function addBadgeImages(map: MapLibreMap, wanted: BadgeImages): void {
  for (const id of wanted) {
    if (!map.hasImage(id)) map.addImage(id, badgeImageOf(id)!, { pixelRatio: PIXEL_RATIO });
  }
}

/**
 * Draws every badge image in the style again, for when their font has arrived after they were
 * first drawn: also those no longer shown, which come back as they are when their number does.
 */
export function redrawBadgeImages(map: MapLibreMap): void {
  for (const id of map.listImages()) {
    const image = badgeImageOf(id);
    if (image) map.updateImage(id, image);
  }
}

/** Removes the badge images not in `wanted`; call after the labels no longer use them. */
export function removeOtherBadgeImages(map: MapLibreMap, wanted: BadgeImages): void {
  for (const id of map.listImages()) {
    if (id.startsWith(BADGE_PREFIX) && !wanted.has(id)) map.removeImage(id);
  }
}

/** Identifies a set of k.ú. whatever their order. */
export const membershipKey = (codes: readonly KuCode[]): string => [...codes].sort().join(',');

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
  const images = new Set<string>();
  const compact = stats.nonEmptyCount > COMPACT_ABOVE;
  for (const [i, d] of state.plan.districts.entries()) {
    const s = stats.byDistrict.get(d.id);
    if (!s || s.kuCount === 0) continue;
    if (s.kuCount === 1 && data.kus[data.index.get(s.codes[0]!)!]!.nazev === d.name) continue;
    const active = d.id === state.activeId;
    // The district's number: its place in creation order, as districtNumber counts it.
    const icon = badgeId(i + 1, active);
    images.add(icon);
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
