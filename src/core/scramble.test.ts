import { cube3x3x3 } from "cubing/puzzles";
import { expect, test, vi } from "vitest";
import { hasWhiteCross, whiteDownSolved } from "./cube.ts";
import { randomCrossPattern, scrambleForPattern } from "./scramble.ts";

const kpuzzle = await cube3x3x3.kpuzzle();

function parity(pieces: number[]): number {
  let result = 0;
  for (let i = 0; i < pieces.length; i++)
    for (let j = i + 1; j < pieces.length; j++) if (pieces[i]! > pieces[j]!) result ^= 1;
  return result;
}

test("constrained random states have legal parity/orientations and fixed cross edges", () => {
  let seed = 12345;
  const random = vi.spyOn(Math, "random").mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
  try {
    for (let trial = 0; trial < 24; trial++) {
      const { EDGES: edges, CORNERS: corners } = randomCrossPattern(kpuzzle).patternData;
      for (const pos of [4, 5, 6, 7]) {
        expect(edges!.pieces[pos]).toBe(pos);
        expect(edges!.orientation[pos]).toBe(0);
      }
      expect(parity(corners!.pieces)).toBe(parity(edges!.pieces));
      expect(corners!.orientation.reduce((sum, ori) => sum + ori, 0) % 3).toBe(0);
      expect(edges!.orientation.reduce((sum, ori) => sum + ori, 0) % 2).toBe(0);
    }
  } finally {
    random.mockRestore();
  }
});

test("the scramble reproduces the target cubies and leaves the white cross solved", async () => {
  const target = randomCrossPattern(kpuzzle);
  const scramble = await scrambleForPattern(target);
  const reproduced = kpuzzle.defaultPattern().applyAlg(scramble);
  expect(reproduced.patternData.CORNERS).toEqual(target.patternData.CORNERS);
  expect(reproduced.patternData.EDGES).toEqual(target.patternData.EDGES);
  expect(scramble).not.toContain("2'");
  expect(hasWhiteCross(whiteDownSolved(kpuzzle).applyAlg(scramble))).toBe(true);
});
