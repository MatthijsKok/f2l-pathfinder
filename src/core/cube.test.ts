import assert from "node:assert/strict";
import { test } from "node:test";
import { cube3x3x3 } from "cubing/puzzles";
import catalogJson from "../data/f2l.json" with { type: "json" };
import type { F2LCatalog } from "./catalog.ts";
import { createF2LModel, hasF2L, hasWhiteCross, whiteDownSolved } from "./cube.ts";
import { crossSolvedScramble, randomCrossPattern } from "./scramble.ts";
import { shortestPath } from "./search.ts";

const kpuzzle = await cube3x3x3.kpuzzle();
const catalog = catalogJson as F2LCatalog;
const model = createF2LModel(kpuzzle, catalog.cases);

function parity(pieces: number[]): number {
  let result = 0;
  for (let i = 0; i < pieces.length; i++)
    for (let j = i + 1; j < pieces.length; j++) if (pieces[i]! > pieces[j]!) result ^= 1;
  return result;
}

test("snapshot algorithms match their source cases, costs, mirrors and all yaw frames", () => {
  // createF2LModel above validates every non-null source entry at all four yaws.
  assert.equal(catalog.cases.filter((entry) => entry.basic).length, 41);
  assert.ok(model.preparedMoveCount > 41 * 4);
  const base = whiteDownSolved(kpuzzle);
  assert.equal(base.patternData.CENTERS!.pieces[5], 0); // white D
  assert.equal(base.patternData.CENTERS!.pieces[2], 2); // green F
  for (const yaw of ["", "y", "y2", "y'"]) {
    assert.ok(model.problem.isGoal(model.stateFromPattern(base.applyAlg(yaw))));
  }
  assert.throws(() => model.stateFromPattern(base.applyAlg("R")), /cross/);
});

test("real-cube paths replay correctly and carry a source ETM cost", () => {
  const base = whiteDownSolved(kpuzzle);
  for (const scramble of ["R U' R'", "R U' R' U2", "L' U' L R U' R'"]) {
    let pattern = base.applyAlg(scramble);
    const result = shortestPath(model.problem, model.stateFromPattern(pattern), {
      maxExpanded: 50_000,
    });
    assert.equal(result.status, "solved", scramble);
    if (result.status !== "solved") continue;
    assert.equal(
      result.cost,
      result.actions.reduce((sum, action) => sum + action.cost, 0),
    );
    for (const [index, action] of result.actions.entries()) {
      pattern = pattern.applyAlg(action.alg);
      assert.ok(hasWhiteCross(pattern));
      assert.deepEqual(model.stateFromPattern(pattern), result.states[index + 1]);
    }
    assert.ok(hasF2L(pattern));
    if (scramble === "R U' R'") assert.equal(result.cost, 3);
  }
});

test("restricting the supplied set does not secretly allow another algorithm", () => {
  const restricted = createF2LModel(kpuzzle, []);
  const initial = restricted.stateFromPattern(whiteDownSolved(kpuzzle).applyAlg("R U' R'"));
  assert.equal(shortestPath(restricted.problem, initial).status, "unreachable");
});

test("constrained random states have legal parity/orientations and fixed cross edges", () => {
  let seed = 12345;
  const random = (upper: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % upper;
  };
  for (let trial = 0; trial < 24; trial++) {
    const { EDGES: edges, CORNERS: corners } = randomCrossPattern(kpuzzle, random).patternData;
    for (const pos of [4, 5, 6, 7]) {
      assert.equal(edges!.pieces[pos], pos);
      assert.equal(edges!.orientation[pos], 0);
    }
    assert.equal(parity(corners!.pieces), parity(edges!.pieces));
    assert.equal(corners!.orientation.reduce((sum, ori) => sum + ori, 0) % 3, 0);
    assert.equal(edges!.orientation.reduce((sum, ori) => sum + ori, 0) % 2, 0);
  }
});

test("cubing.js derives an executable scramble with the white cross solved", async () => {
  const scramble = await crossSolvedScramble(kpuzzle);
  assert.ok(scramble.length > 0);
  assert.ok(hasWhiteCross(whiteDownSolved(kpuzzle).applyAlg(scramble)));
});
