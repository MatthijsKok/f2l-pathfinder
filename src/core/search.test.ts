import assert from "node:assert/strict";
import { test } from "node:test";
import { shortestPath } from "./search.ts";
import type { SearchProblem, Transition } from "./search.ts";

function graph(edges: Record<string, [string, string, number][]>): SearchProblem<string, string> {
  return {
    key: (state) => state,
    isGoal: (state) => state === "F2L",
    expand: (state) =>
      (edges[state] ?? []).map(([action, next, cost]) => ({ action, state: next, cost })),
  };
}

test("search re-evaluates the changed state, not a static ranking of starting cases", () => {
  const problem = graph({
    start: [
      ["A", "after-A", 2],
      ["B", "after-B", 4],
    ],
    "after-A": [["B-hard", "F2L", 12]],
    "after-B": [["A-easy", "F2L", 3]],
  });
  const result = shortestPath(problem, "start");
  assert.equal(result.status, "solved");
  if (result.status !== "solved") return;
  assert.equal(result.cost, 7);
  assert.deepEqual(result.actions, ["B", "A-easy"]);
  assert.deepEqual(result.states, ["start", "after-B", "F2L"]);
});

test("U alignment is a costed action; different algorithm sets change the answer", () => {
  const edges: Record<string, [string, string, number][]> = {
    start: [
      ["long", "F2L", 9],
      ["U2", "aligned", 1],
    ],
    aligned: [["short", "F2L", 3]],
  };
  const result = shortestPath(graph(edges), "start");
  assert.equal(result.status === "solved" && result.cost, 4);
  const restricted = shortestPath(graph({ start: edges.start! }), "start");
  assert.equal(restricted.status === "solved" && restricted.cost, 9);
});

test("cycles and a more expensive earlier arrival do not prevent the best path", () => {
  const result = shortestPath(
    graph({
      start: [
        ["direct", "same-state", 8],
        ["U", "detour", 1],
      ],
      detour: [
        ["back", "start", 1],
        ["cheap", "same-state", 2],
      ],
      "same-state": [["insert", "F2L", 1]],
    }),
    "start",
  );
  assert.equal(result.status === "solved" && result.cost, 4);
});

test("already solved, no path, and budget exhaustion are distinct results", () => {
  assert.equal(shortestPath(graph({}), "F2L").status, "solved");
  assert.equal(
    shortestPath(graph({ start: [["cycle", "start", 1]] }), "start").status,
    "unreachable",
  );
  assert.equal(
    shortestPath(graph({ start: [["insert", "F2L", 1]] }), "start", { maxExpanded: 0 }).status,
    "limit",
  );
  assert.equal(
    shortestPath(graph({}), "start", { signal: AbortSignal.abort() }).status,
    "cancelled",
  );
});

test("invalid costs are rejected", () => {
  for (const cost of [-1, NaN, Infinity]) {
    const problem: SearchProblem<string, string> = {
      key: (s) => s,
      isGoal: () => false,
      expand: (): Transition<string, string>[] => [{ state: "bad", action: "bad", cost }],
    };
    assert.throws(() => shortestPath(problem, "start"), /non-negative/);
  }
});
