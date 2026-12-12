import { planReducer, type PlanAction } from './plan';
import type { AppState, Geo } from './types';

export const HISTORY_LIMIT = 200;

/**
 * Undo history. Only plan changes create undo steps; changing the active district
 * alone does not. While a brush stroke is open (`strokeBase` set), all its changes
 * collapse into one step.
 */
export interface History {
  past: readonly AppState[];
  present: AppState;
  future: readonly AppState[];
  strokeBase: AppState | null;
}

export type Action =
  | PlanAction
  | { type: 'undo' }
  /** Undoes the last step only if it was the one taken from `before` (see `isLastStep`). */
  | { type: 'undoStep'; before: AppState }
  | { type: 'redo' }
  | { type: 'beginStroke' }
  | { type: 'endStroke' };

export function initHistory(present: AppState): History {
  return { past: [], present, future: [], strokeBase: null };
}

function pushPast(past: readonly AppState[], state: AppState): AppState[] {
  const next = [...past, state];
  return next.length > HISTORY_LIMIT ? next.slice(next.length - HISTORY_LIMIT) : next;
}

function undo(h: History): History {
  const prev = h.past[h.past.length - 1];
  if (!prev || h.strokeBase) return h;
  return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future], strokeBase: null };
}

/**
 * True while the newest undo step leads back to `before`, i.e. undo would revert exactly the change
 * made from that state. False when that change created no step or anything has been done since.
 */
export function isLastStep(h: History, before: AppState): boolean {
  return !h.strokeBase && h.past.length > 0 && h.past[h.past.length - 1] === before;
}

export function historyReducer(h: History, action: Action, geo: Geo): History {
  switch (action.type) {
    case 'undo':
      return undo(h);
    case 'undoStep':
      return isLastStep(h, action.before) ? undo(h) : h;
    case 'redo': {
      const [next, ...rest] = h.future;
      if (!next || h.strokeBase) return h;
      return { past: pushPast(h.past, h.present), present: next, future: rest, strokeBase: null };
    }
    case 'beginStroke':
      return h.strokeBase ? h : { ...h, strokeBase: h.present };
    case 'endStroke': {
      const base = h.strokeBase;
      if (!base) return h;
      if (base.plan === h.present.plan) return { ...h, strokeBase: null };
      return { past: pushPast(h.past, base), present: h.present, future: [], strokeBase: null };
    }
    default: {
      const next = planReducer(h.present, action, geo);
      if (next === h.present) return h;
      if (next.plan === h.present.plan || h.strokeBase) return { ...h, present: next };
      return { past: pushPast(h.past, h.present), present: next, future: [], strokeBase: null };
    }
  }
}

export const canUndo = (h: History): boolean => h.past.length > 0 && !h.strokeBase;
export const canRedo = (h: History): boolean => h.future.length > 0 && !h.strokeBase;
