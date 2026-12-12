import type { MultiPolygon, Polygon, Topology } from 'topojson-specification';

/** Properties of one k.ú. as shipped in ku.topo.json. */
export interface KuProps {
  /** 6-digit RÚIAN code. */
  kod: string;
  nazev: string;
  /** Population at the end of `Meta.popYear`. */
  pop: number;
  /** Today's MČ covering the largest part of the k.ú. area. */
  mcMajority: string;
  /** Share of the area covered by `mcMajority`, 0–1. */
  mcShare: number;
  /** The k.ú. is split between several MČ (majority share < 95 %). */
  mcSplit: boolean;
  /** Label point. */
  lx: number;
  ly: number;
}

export interface SourceRef {
  name: string;
  url: string;
  licence: string;
}

export interface Meta {
  popTotal: number;
  popYear: number;
  popPreliminary: boolean;
  kuCount: number;
  mcCount: number;
  sources: SourceRef[];
}

type KuGeometry = Polygon<KuProps> | MultiPolygon<KuProps>;

interface KuCollection {
  type: 'GeometryCollection';
  geometries: KuGeometry[];
}

export type KuTopology = Topology<{ ku: KuCollection }>;
