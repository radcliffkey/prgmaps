import { mesh } from 'topojson-client';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { GeoJSON } from 'geojson';
import type { Dataset } from '../data/dataset';
import type { KuProps } from '../data/types';
import { colorOf } from '../state/colors';
import { planStats } from '../state/selectors';
import type { AppState, DistrictId } from '../state/types';
import { addPillImages, districtLabels, DistrictShapes, removeOtherPillImages, type PillImages } from './districtLabels';
import { EMPTY_FC, SRC } from './layers';

function setData(map: MapLibreMap, id: string, data: GeoJSON): void {
  void map.getSource<GeoJSONSource>(id)?.setData(data);
}

interface KuVisual {
  color: string | null;
  assigned: boolean;
  active: boolean;
  dimmed: boolean;
}

function kuVisual(state: AppState, kod: string, colors: Map<DistrictId, string>): KuVisual {
  const owner = state.plan.assign[kod];
  return {
    color: owner === undefined ? null : (colors.get(owner) ?? null),
    assigned: owner !== undefined,
    active: owner !== undefined && owner === state.activeId,
    dimmed: state.activeId !== null && owner !== state.activeId,
  };
}

const sameVisual = (a: KuVisual, b: KuVisual): boolean =>
  a.color === b.color && a.assigned === b.assigned && a.active === b.active && a.dimmed === b.dimmed;

/**
 * Returns a function that brings the map in line with `next`, touching only what changed
 * since `prev` (null on the first call).
 */
export function createMapSync(map: MapLibreMap, data: Dataset): (prev: AppState | null, next: AppState) => void {
  const shapes = new DistrictShapes(data);
  const kuObject = data.topology.objects.ku;
  let activeKey: string | null = null;
  let labelsJson = '';
  let shownImages: PillImages = new Map();

  return (prev, next) => {
    if (prev && prev.plan === next.plan && prev.activeId === next.activeId) return;

    const nextColors = colorOf(next.plan);
    const prevColors = prev ? colorOf(prev.plan) : null;
    data.kus.forEach((ku, i) => {
      const v = kuVisual(next, ku.kod, nextColors);
      if (prev && prevColors && sameVisual(kuVisual(prev, ku.kod, prevColors), v)) return;
      map.setFeatureState({ source: SRC.ku, id: i }, { ...v });
    });

    if (!prev) setData(map, SRC.outline, mesh(data.topology, kuObject, (a, b) => a === b));
    if (prev?.plan.assign !== next.plan.assign) {
      const ownerOf = (g: { properties?: unknown }): string | undefined => next.plan.assign[(g.properties as KuProps).kod];
      setData(map, SRC.borders, mesh(data.topology, kuObject, (a, b) => a !== b && ownerOf(a) !== ownerOf(b)));
    }

    const stats = planStats(next.plan, data);
    const activeCodes = next.activeId === null ? [] : (stats.byDistrict.get(next.activeId)?.codes ?? []);
    const key = activeCodes.length > 0 ? [...activeCodes].sort().join(',') : null;
    if (key !== activeKey) {
      activeKey = key;
      setData(
        map,
        SRC.active,
        activeCodes.length > 0 ? { type: 'Feature', properties: {}, geometry: shapes.geometry(activeCodes) } : EMPTY_FC,
      );
    }

    const { labels, images } = districtLabels(data, shapes, next, stats);
    const json = JSON.stringify(labels);
    if (json !== labelsJson) {
      labelsJson = json;
      addPillImages(map, images);
      // Images of the labels shown until now may still be drawn until the new data is laid out.
      removeOtherPillImages(map, new Map([...shownImages, ...images]));
      setData(map, SRC.districtPoints, labels);
      shownImages = images;
    }
    shapes.prune();
  };
}
