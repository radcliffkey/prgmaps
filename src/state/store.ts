import { historyReducer, initHistory, type Action, type History } from './history';
import { createObservable } from './observable';
import type { AppState, Geo } from './types';

export interface Store {
  getState(): History;
  dispatch(action: Action): void;
  /** Calls `listener(next, prev)` after every change; returns an unsubscribe function. */
  subscribe(listener: (next: History, prev: History) => void): () => void;
}

export function createStore(geo: Geo, initial: AppState): Store {
  const state = createObservable(initHistory(initial));
  return {
    getState: state.get,
    dispatch: (action) => state.set(historyReducer(state.get(), action, geo)),
    subscribe: state.subscribe,
  };
}
