import type { KuProps } from '../data/types';

/** 6-digit RÚIAN code of a k.ú. */
export type KuCode = string;
export const KU_CODE_RE = /^\d{6}$/;
export type DistrictId = string;

export interface District {
  id: DistrictId;
  name: string;
  /** #rrggbb */
  color: string;
}

/** A (possibly partial) division of Prague: districts plus the k.ú. → district assignment. */
export interface Plan {
  districts: readonly District[];
  assign: Readonly<Record<KuCode, DistrictId>>;
}

export interface AppState {
  plan: Plan;
  /** District that clicks on the map add k.ú. to. */
  activeId: DistrictId | null;
}

/** The static geography the state logic needs; satisfied by the loaded dataset. */
export interface Geo {
  /** All k.ú., sorted by code. */
  kus: readonly KuProps[];
  /** Code → index into `kus`. */
  index: ReadonlyMap<KuCode, number>;
  /** Adjacency by index into `kus`. */
  neighbors: readonly (readonly number[])[];
}

export const EMPTY_PLAN: Plan = { districts: [], assign: {} };
