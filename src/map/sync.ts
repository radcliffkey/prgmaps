import { mesh } from 'topojson-client';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { GeoJSON } from 'geojson';
import type { Dataset } from '../data/dataset';
import type { KuProps } from '../data/types';
import { hatchOf } from '../state/hatch';
import { colorOf } from '../state/colors';
import { planStats } from '../state/selectors';
import type { AppState, DistrictId } from '../state/types';
import { addBadgeImages, districtLabels, DistrictShapes, redrawBadgeImages, removeOtherBadgeImages, type BadgeImages } from './districtLabels';
import { badgeFontLoaded, badgeFontReady } from './fonts';
import { EMPTY_FC, SRC } from './layers';

function setData(map: MapLibreMap, id: string, data: GeoJSON): void {
  void map.getSource<GeoJSONSource>(id)?.setData(data);
}

/** The feature-state of one k.ú.: everything that its fill and hatch layers draw from. */
interface KuVisual {
  /** Tint of the owner's colour, null when unassigned. */
  tint: string | null;
  /** Hatch pattern id of the owner's colour, -1 when unassigned. */
  hatch: number;
  assigned: boolean;
  dimmed: boolean;
}

function kuVisual(state: AppState, kod: string, colors: Map<DistrictId, string>): KuVisual {
  const owner = state.plan.assign[kod];
  const color = owner === undefined ? undefined : colors.get(owner);
  const hatch = color === undefined ? null : hatchOf(color);
  return {
    tint: hatch?.tint ?? null,
    hatch: hatch?.id ?? -1,
    assigned: owner !== undefined,
    dimmed: state.activeId !== null && owner !== state.activeId,
  };
}

const sameVisual = (a: KuVisual, b: KuVisual): boolean =>
  a.tint === b.tint && a.hatch === b.hatch && a.assigned === b.assigned && a.dimmed === b.dimmed;

/**
 * Returns a function that brings the map in line with `next`, touching only what changed
 * since `prev` (null on the first call). The look of every k.ú. (tint, hatch, dimmed, and hover
 * elsewhere) lives in feature-state, so the k.ú. source is never reloaded; the active
 * district's red outline and hatch come from its own small source.
 */
export function createMapSync(map: MapLibreMap, data: Dataset): (prev: AppState | null, next: AppState) => void {
  const shapes = new DistrictShapes(data);
  const kuObject = data.topology.objects.ku;
  let activeKey: string | null = null;
  let labelsJson = '';
  let shownImages: BadgeImages = new Map();

  // Badges drawn before the font arrived used a fallback face: redraw them all once it is there.
  if (!badgeFontReady()) {
    void badgeFontLoaded().then(() => {
      if (!map._removed) redrawBadgeImages(map);
    });
  }

  return (prev, next) => {
    if (prev && prev.plan === next.plan && prev.activeId === next.activeId) return;

    const nextColors = colorOf(next.plan);
    const prevColors = prev ? colorOf(prev.plan) : null;
    data.kus.forEach((ku, i) => {
      const v = kuVisual(next, ku.kod, nextColors);
      if (prev && prevColors && sameVisual(kuVisual(prev, ku.kod, prevColors), v)) return;
      map.setFeatureState({ source: SRC.ku, id: i }, { ...v });
    });

    // First of the source updates: the active district's red hatch comes from this one, and
    // until it lands its newly added k.ú. show their tint only.
    const stats = planStats(next.plan, data);
    const activeCodes = next.activeId === null ? [] : (stats.byDistrict.get(next.activeId)?.codes ?? []);
    const activeColor = next.activeId === null ? undefined : nextColors.get(next.activeId);
    const activeHatch = activeColor === undefined ? -1 : hatchOf(activeColor).id;
    const key = activeCodes.length > 0 ? `${activeHatch}:${[...activeCodes].sort().join(',')}` : null;
    if (key !== activeKey) {
      activeKey = key;
      setData(
        map,
        SRC.active,
        activeCodes.length > 0
          ? { type: 'Feature', properties: { hatch: activeHatch }, geometry: shapes.geometry(activeCodes) }
          : EMPTY_FC,
      );
    }

    if (!prev) setData(map, SRC.outline, mesh(data.topology, kuObject, (a, b) => a === b));
    if (prev?.plan.assign !== next.plan.assign) {
      const ownerOf = (g: { properties?: unknown }): string | undefined => next.plan.assign[(g.properties as KuProps).kod];
      setData(map, SRC.borders, mesh(data.topology, kuObject, (a, b) => a !== b && ownerOf(a) !== ownerOf(b)));
    }

    const { labels, images } = districtLabels(data, shapes, next, stats);
    const json = JSON.stringify(labels);
    if (json !== labelsJson) {
      labelsJson = json;
      addBadgeImages(map, images);
      // Images of the labels shown until now may still be drawn until the new data is laid out.
      removeOtherBadgeImages(map, new Map([...shownImages, ...images]));
      setData(map, SRC.districtPoints, labels);
      shownImages = images;
    }
    shapes.prune();
  };
}
