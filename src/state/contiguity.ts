/**
 * Connected components of a subset of k.ú., where two k.ú. are connected when
 * they share a border. `neighbors[i]` lists the indices adjacent to index `i`.
 */
export function components(members: Iterable<number>, neighbors: readonly (readonly number[])[]): number[][] {
  const pending = new Set(members);
  const result: number[][] = [];
  for (const start of pending) {
    const comp: number[] = [];
    const queue = [start];
    pending.delete(start);
    while (queue.length > 0) {
      const cur = queue.pop()!;
      comp.push(cur);
      for (const n of neighbors[cur] ?? []) {
        if (pending.delete(n)) queue.push(n);
      }
    }
    result.push(comp);
  }
  return result;
}
