import { merge } from 'topojson-client';
import type { Map as MapLibreMap, StyleImageMetadata } from 'maplibre-gl';
import type { Feature, FeatureCollection, MultiPolygon, Point } from 'geojson';
import type { Dataset } from '../data/dataset';
import { labelPoint, type LngLat } from '../geo/geometry';
import type { PlanStats } from '../state/selectors';
import type { AppState, KuCode } from '../state/types';
import { formatPeopleShort } from '../ui/format';
import { ACTIVE_PILL_COLOR } from './layers';

const PIXEL_RATIO = 2;
const RADIUS = 9;
const SHADOW = 4;
const SIZE = 2 * (RADIUS + SHADOW) + 8;
/** With more districts than this, labels are plain names without a pill (except the active one). */
const COMPACT_ABOVE = 20;
const PILL_PREFIX = 'pill-';

/**
 * Stretchable rounded "pill" behind a district label: white fill, border in the
 * district colour (dark for the active district) and a soft shadow.
 */
function pillImage(color: string, active: boolean): { image: ImageData; options: Partial<StyleImageMetadata> } {
  const px = SIZE * PIXEL_RATIO;
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(PIXEL_RATIO, PIXEL_RATIO);
  const x = SHADOW;
  const y = SHADOW - 1;
  const w = SIZE - 2 * SHADOW;
  const h = SIZE - 2 * SHADOW;
  ctx.shadowColor = 'rgba(17, 24, 39, 0.22)';
  ctx.shadowBlur = SHADOW;
  ctx.shadowOffsetY = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, RADIUS);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  const border = active ? 2.6 : 2;
  ctx.lineWidth = border;
  ctx.strokeStyle = active ? ACTIVE_PILL_COLOR : color;
  ctx.beginPath();
  ctx.roundRect(x + border / 2, y + border / 2, w - border, h - border, RADIUS - border / 2);
  ctx.stroke();
  const inner = (SHADOW + RADIUS) * PIXEL_RATIO;
  return {
    image: ctx.getImageData(0, 0, px, px),
    options: {
      pixelRatio: PIXEL_RATIO,
      stretchX: [[inner, px - inner]],
      stretchY: [[inner, px - inner]],
      content: [inner - 4, inner - 4, px - inner + 4, px - inner + 4],
    },
  };
}

/** Image id of a pill; the active one does not depend on the colour. */
const pillId = (color: string, active: boolean): string => (active ? `${PILL_PREFIX}active` : `${PILL_PREFIX}${color.slice(1).toLowerCase()}`);

export type PillImages = Map<string, { color: string; active: boolean }>;

/** Adds the missing pill images; call before the labels that use them are set. */
export function addPillImages(map: MapLibreMap, wanted: PillImages): void {
  for (const [id, { color, active }] of wanted) {
    if (map.hasImage(id)) continue;
    const { image, options } = pillImage(color, active);
    map.addImage(id, image, options);
  }
}

/** Removes the pill images not in `wanted`; call after the labels no longer use them. */
export function removeOtherPillImages(map: MapLibreMap, wanted: PillImages): void {
  for (const id of map.listImages()) {
    if (id.startsWith(PILL_PREFIX) && !wanted.has(id)) map.removeImage(id);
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
 * Label features for the non-empty districts, and the pill images they use. A district made of
 * a single k.ú. of the same name gets no label: the k.ú. label already says it.
 */
export function districtLabels(
  data: Dataset,
  shapes: DistrictShapes,
  state: AppState,
  stats: PlanStats,
): { labels: FeatureCollection<Point>; images: PillImages } {
  const features: Feature<Point>[] = [];
  const images: PillImages = new Map();
  const compact = stats.nonEmptyCount > COMPACT_ABOVE;
  for (const d of state.plan.districts) {
    const s = stats.byDistrict.get(d.id);
    if (!s || s.kuCount === 0) continue;
    if (s.kuCount === 1 && data.kus[data.index.get(s.codes[0]!)!]!.nazev === d.name) continue;
    const active = d.id === state.activeId;
    const icon = pillId(d.color, active);
    if (!compact || active) images.set(icon, { color: d.color, active });
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: shapes.labelPoint(s.codes) },
      properties: { name: d.name, popText: formatPeopleShort(s.pop), pop: s.pop, color: d.color, icon, compact, active },
    });
  }
  return { labels: { type: 'FeatureCollection', features }, images };
}
