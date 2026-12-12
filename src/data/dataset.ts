import { bbox, neighbors } from 'topojson-client';
import type { FeatureCollection, LineString, MultiLineString } from 'geojson';
import type { Bbox } from '../geo/geometry';
import type { Geo, KuCode } from '../state/types';
import type { KuProps, KuTopology, Meta } from './types';

export interface Dataset extends Geo {
  /** k.ú. polygons in code order (same order as `kus`). */
  topology: KuTopology;
  /** Today's MČ boundaries (inner lines only). */
  mcLines: FeatureCollection<LineString | MultiLineString>;
  meta: Meta;
  bounds: Bbox;
  /** Number of k.ú. split between several of today's MČ. */
  mcSplitCount: number;
}

/** Builds the runtime dataset from the three shipped data files. */
export function buildDataset(topology: KuTopology, meta: Meta, mcLines: Dataset['mcLines']): Dataset {
  const geometries = topology.objects.ku.geometries;
  const kus = geometries.map((g) => g.properties!);
  const index = new Map<KuCode, number>(kus.map((k: KuProps, i) => [k.kod, i]));
  return {
    topology,
    kus,
    index,
    neighbors: neighbors(geometries),
    mcLines,
    meta,
    bounds: bbox(topology) as Bbox,
    mcSplitCount: kus.filter((k) => k.mcSplit).length,
  };
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function loadDataset(base: string): Promise<Dataset> {
  const [topology, meta, mcLines] = await Promise.all([
    getJson<KuTopology>(`${base}data/ku.topo.json`),
    getJson<Meta>(`${base}data/meta.json`),
    getJson<Dataset['mcLines']>(`${base}data/mc.geojson`),
  ]);
  return buildDataset(topology, meta, mcLines);
}
