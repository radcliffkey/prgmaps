/** A value that notifies its subscribers on every change (identity comparison). */
export interface Observable<T> {
  get(): T;
  set(value: T): void;
  /** Calls `listener(next, prev)` after every change; returns an unsubscribe function. */
  subscribe(listener: (next: T, prev: T) => void): () => void;
}

export function createObservable<T>(initial: T): Observable<T> {
  let value = initial;
  const listeners = new Set<(next: T, prev: T) => void>();
  return {
    get: () => value,
    set(next) {
      if (next === value) return;
      const prev = value;
      value = next;
      for (const l of [...listeners]) l(next, prev);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
