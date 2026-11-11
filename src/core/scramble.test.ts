import { expect, test } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import { hasWhiteCross, whiteDownSolved } from "./cube.ts";
import { crossSolvedScramble, randomCrossPattern } from "./scramble.ts";

const kpuzzle = await cube3x3x3.kpuzzle();

function parity(pieces: number[]): number {
  let result = 0;
  for (let i = 0; i < pieces.length; i++)
    for (let j = i + 1; j < pieces.length; j++) if (pieces[i]! > pieces[j]!) result ^= 1;
  return result;
}

test("constrained random states have legal parity/orientations and fixed cross edges", () => {
  let seed = 12345;
  const random = (upper: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % upper;
  };
  for (let trial = 0; trial < 24; trial++) {
    const { EDGES: edges, CORNERS: corners } = randomCrossPattern(kpuzzle, random).patternData;
    for (const pos of [4, 5, 6, 7]) {
      expect(edges!.pieces[pos]).toBe(pos);
      expect(edges!.orientation[pos]).toBe(0);
    }
    expect(parity(corners!.pieces)).toBe(parity(edges!.pieces));
    expect(corners!.orientation.reduce((sum, ori) => sum + ori, 0) % 3).toBe(0);
    expect(edges!.orientation.reduce((sum, ori) => sum + ori, 0) % 2).toBe(0);
  }
});

test("cubing.js derives an executable scramble with the white cross solved", async () => {
  const scramble = await crossSolvedScramble(kpuzzle);
  expect(scramble.length).toBeGreaterThan(0);
  expect(scramble).not.toContain("2'");
  expect(hasWhiteCross(whiteDownSolved(kpuzzle).applyAlg(scramble))).toBe(true);
});
