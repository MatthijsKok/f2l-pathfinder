import { cube3x3x3 } from "cubing/puzzles";
import { expect, test } from "vitest";
import catalogJson from "../data/f2l.json" with { type: "json" };
import preparedJson from "../data/f2l.prepared.json" with { type: "json" };
import type { F2LCatalog } from "./catalog.ts";
import {
  createF2LModel,
  hasF2L,
  hasWhiteCross,
  loadF2LModel,
  prepareCatalog,
  type PreparedCatalog,
  whiteDownSolved,
} from "./cube.ts";
import { shortestPath } from "./search.ts";

const kpuzzle = await cube3x3x3.kpuzzle();
const catalog = catalogJson as F2LCatalog;
const prepared = preparedJson as PreparedCatalog;
const model = loadF2LModel(kpuzzle, prepared);

test("snapshot algorithms match their source cases, costs, mirrors and all yaw frames", () => {
  // Recompile offline so stale checked-in data or incompatible cubing.js changes fail CI.
  expect(prepared).toEqual(prepareCatalog(kpuzzle, catalog.cases));
  expect(catalog.cases.filter((entry) => entry.basic)).toHaveLength(41);
  expect(model.preparedMoveCount).toBeGreaterThan(41 * 4);
  const base = whiteDownSolved(kpuzzle);
  expect(base.patternData.CENTERS!.pieces[5]).toBe(0); // white D
  expect(base.patternData.CENTERS!.pieces[2]).toBe(2); // green F
  for (const yaw of ["", "y", "y2", "y'"]) {
    expect(model.problem.isGoal(model.stateFromPattern(base.applyAlg(yaw)))).toBe(true);
  }
  expect(() => model.stateFromPattern(base.applyAlg("R"))).toThrow(/cross/);
});

test("real-cube paths replay correctly and carry a source ETM cost", () => {
  const base = whiteDownSolved(kpuzzle);
  for (const scramble of ["R U' R'", "R U' R' U2", "L' U' L R U' R'"]) {
    let pattern = base.applyAlg(scramble);
    const result = shortestPath(model.problem, model.stateFromPattern(pattern), {
      maxExpanded: 50_000,
    });
    expect(result.status, scramble).toBe("solved");
    if (result.status !== "solved") continue;
    expect(result.cost).toBe(result.actions.reduce((sum, action) => sum + action.cost, 0));
    for (const [index, action] of result.actions.entries()) {
      pattern = pattern.applyAlg(action.alg);
      expect(hasWhiteCross(pattern)).toBe(true);
      expect(model.stateFromPattern(pattern)).toEqual(result.states[index + 1]);
    }
    expect(hasF2L(pattern)).toBe(true);
    if (scramble === "R U' R'") expect(result.cost).toBe(3);
  }
});

test("lookup buckets retain all supplied algorithms for a matching case", () => {
  const entry = catalog.cases.find((entry) => entry.slots.FR !== null)!;
  const duplicated = createF2LModel(kpuzzle, [entry, entry]);
  const initial = whiteDownSolved(kpuzzle).applyAlg(entry.setup).applyAlg(entry.slots.FR!.auf);
  const matches = Iterator.from(duplicated.problem.expand(duplicated.stateFromPattern(initial)))
    .filter((transition) => transition.action.kind === "case" && transition.action.slot === "FR")
    .toArray();
  expect(matches).toHaveLength(2);
  expect(matches[0]).toEqual(matches[1]);
});

test("basic mode excludes advanced matches from the shared tables in every yaw", () => {
  const basic = loadF2LModel(kpuzzle, prepared, false);
  const entry = catalog.cases.find((entry) => !entry.basic && entry.slots.FR)!;
  for (const yaw of ["", "y", "y2", "y'"]) {
    const pattern = whiteDownSolved(kpuzzle)
      .applyAlg(yaw)
      .applyAlg(entry.setup)
      .applyAlg(entry.slots.FR!.auf);
    const state = model.stateFromPattern(pattern);
    const all = [...model.problem.expand(state)];
    expect(all.some(({ action }) => action.kind === "case" && action.code === entry.code)).toBe(
      true,
    );
    expect([...basic.problem.expand(state)]).toEqual(
      all.filter(({ action }) => action.kind === "u" || !action.advanced),
    );
  }
});

test("restricting the supplied set does not secretly allow another algorithm", () => {
  const restricted = createF2LModel(kpuzzle, []);
  const initial = restricted.stateFromPattern(whiteDownSolved(kpuzzle).applyAlg("R U' R'"));
  expect(shortestPath(restricted.problem, initial).status).toBe("unreachable");
});
