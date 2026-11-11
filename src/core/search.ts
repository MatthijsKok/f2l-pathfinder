export interface Transition<State, Action> {
  state: State;
  action: Action;
  cost: number;
}

export interface SearchProblem<State, Action> {
  key(state: State): string | number;
  isGoal(state: State): boolean;
  expand(state: State): Iterable<Transition<State, Action>>;
  /** Optional admissible lower bound. Omit for Dijkstra / uniform-cost search. */
  heuristic?(state: State): number;
}

export interface SearchOptions {
  maxExpanded?: number;
  maxDurationMs?: number;
  signal?: AbortSignal;
  onProgress?(expanded: number): void;
}

export type SearchResult<State, Action> =
  | {
      status: "solved";
      cost: number;
      states: State[];
      actions: Action[];
      expanded: number;
      visited: number;
    }
  | { status: "unreachable" | "limit" | "cancelled"; expanded: number; visited: number };

interface Node<State, Action> {
  state: State;
  cost: number;
  priority: number;
  serial: number;
  parent?: Node<State, Action>;
  action?: Action;
}

class MinHeap<T> {
  private items: T[] = [];
  private compare: (a: T, b: T) => number;
  constructor(compare: (a: T, b: T) => number) {
    this.compare = compare;
  }
  get size(): number {
    return this.items.length;
  }
  push(item: T): void {
    let index = this.items.length;
    this.items.push(item);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.compare(this.items[parent]!, item) <= 0) break;
      this.items[index] = this.items[parent]!;
      index = parent;
    }
    this.items[index] = item;
  }
  pop(): T {
    const first = this.items[0]!;
    const last = this.items.pop()!;
    if (!this.items.length) return first;
    let index = 0;
    while (index * 2 + 1 < this.items.length) {
      let child = index * 2 + 1;
      if (
        child + 1 < this.items.length &&
        this.compare(this.items[child + 1]!, this.items[child]!) < 0
      )
        child++;
      if (this.compare(last, this.items[child]!) <= 0) break;
      this.items[index] = this.items[child]!;
      index = child;
    }
    this.items[index] = last;
    return first;
  }
}

/** Exact shortest path over the supplied transitions; no F2L or catalog knowledge here. */
export function shortestPath<State, Action>(
  problem: SearchProblem<State, Action>,
  start: State,
  options: SearchOptions = {},
): SearchResult<State, Action> {
  const started = performance.now();
  const queue = new MinHeap<Node<State, Action>>(
    (a, b) => a.priority - b.priority || b.cost - a.cost || a.serial - b.serial,
  );
  const estimate = (state: State): number => {
    const value = problem.heuristic?.(state) ?? 0;
    if (!Number.isFinite(value) || value < 0)
      throw new Error("Heuristic must be finite and non-negative");
    return value;
  };
  const best = new Map<string | number, number>([[problem.key(start), 0]]);
  let serial = 0;
  let expanded = 0;
  queue.push({ state: start, cost: 0, priority: estimate(start), serial: serial++ });
  while (queue.size) {
    if (options.signal?.aborted) return { status: "cancelled", expanded, visited: best.size };
    if (performance.now() - started >= (options.maxDurationMs ?? Infinity)) {
      return { status: "limit", expanded, visited: best.size };
    }
    const current = queue.pop();
    if (current.cost !== best.get(problem.key(current.state))) continue;
    if (problem.isGoal(current.state)) {
      const states: State[] = [];
      const actions: Action[] = [];
      for (let node: Node<State, Action> | undefined = current; node; node = node.parent) {
        states.push(node.state);
        if (node.parent) actions.push(node.action!);
      }
      return {
        status: "solved",
        cost: current.cost,
        states: states.reverse(),
        actions: actions.reverse(),
        expanded,
        visited: best.size,
      };
    }
    if (expanded >= (options.maxExpanded ?? Infinity))
      return { status: "limit", expanded, visited: best.size };
    expanded++;
    if (expanded % 2048 === 0) options.onProgress?.(expanded);
    for (const next of problem.expand(current.state)) {
      if (!Number.isFinite(next.cost) || next.cost < 0)
        throw new Error("Transition costs must be finite and non-negative");
      const cost = current.cost + next.cost;
      const key = problem.key(next.state);
      if (cost >= (best.get(key) ?? Infinity)) continue;
      best.set(key, cost);
      queue.push({
        state: next.state,
        cost,
        priority: cost + estimate(next.state),
        serial: serial++,
        parent: current,
        action: next.action,
      });
    }
  }
  return { status: "unreachable", expanded, visited: best.size };
}
