import assert from "node:assert/strict";
import test from "node:test";
import { cube3x3x3 } from "cubing/puzzles";
import { normalizeScrambleNotation } from "./notation.ts";

test("scramble half turns never have prime ticks", async () => {
  const input = "R2' U2' F2' D2' L2' B2' R U' F2";
  const normalized = normalizeScrambleNotation(input);
  assert.equal(normalized, "R2 U2 F2 D2 L2 B2 R U' F2");
  const kpuzzle = await cube3x3x3.kpuzzle();
  assert.deepEqual(
    kpuzzle.defaultPattern().applyAlg(normalized).patternData,
    kpuzzle.defaultPattern().applyAlg(input).patternData,
  );
});

test("scramble notation preserves separate moves and quarter-turn primes", () => {
  assert.equal(normalizeScrambleNotation("R R' U2' U2"), "R R' U2 U2");
});
