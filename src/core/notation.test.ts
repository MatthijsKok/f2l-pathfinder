import { Alg } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";
import { expect, test } from "vitest";
import { executionMoves, mirrorAlg, normalizeScrambleNotation } from "./notation.ts";

test("ETM preserves written moves and counts rotations and half turns once", () => {
  expect(executionMoves("R' U2 R R U R'")).toHaveLength(6);
  expect(executionMoves("y' r U2 M'")).toHaveLength(4);
});

test("mirroring reflects moves without changing half-turn notation", () => {
  expect(mirrorAlg("R U2 R' y'", "LR")).toBe("L' U2 L y");
});

test("mirroring handles empty and expanded algorithms", () => {
  expect(mirrorAlg("", "LR")).toBe("");
  expect(mirrorAlg("(R U R')2", "LR")).toBe("L' U' L L' U' L");
  expect(mirrorAlg("F S z U2", "FB")).toBe("B' S z U2");
});

test("scramble half turns never have prime ticks", async () => {
  const input = new Alg("R2' U2' F2' D2' L2' B2' R U' F2");
  const normalized = normalizeScrambleNotation(input);
  expect(normalized.toString()).toBe("R2 U2 F2 D2 L2 B2 R U' F2");
  const kpuzzle = await cube3x3x3.kpuzzle();
  expect(kpuzzle.defaultPattern().applyAlg(normalized).patternData).toEqual(
    kpuzzle.defaultPattern().applyAlg(input).patternData,
  );
});

test("scramble notation preserves separate moves and quarter-turn primes", () => {
  expect(normalizeScrambleNotation(new Alg("R R' U2' U2")).toString()).toBe("R R' U2 U2");
});
