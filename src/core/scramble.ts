import { KPattern } from "cubing/kpuzzle";
import type { KPuzzle } from "cubing/kpuzzle";
import { cube3x3x3 } from "cubing/puzzles";
import { experimentalSolve3x3x3IgnoringCenters } from "cubing/search";
import { hasWhiteCross, whiteDownSolved } from "./cube.ts";
import { normalizeScrambleNotation } from "./notation.ts";

export type RandomInt = (upperExclusive: number) => number;

const randomInt: RandomInt = (upper) => {
  const range = 2 ** 32;
  const ceiling = range - (range % upper);
  const value = new Uint32Array(1);
  do {
    crypto.getRandomValues(value);
  } while (value[0]! >= ceiling);
  return value[0]! % upper;
};

function shuffled(size: number, random: RandomInt): number[] {
  const result = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const j = random(i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

function parity(pieces: number[]): number {
  let parity = 0;
  for (let i = 0; i < pieces.length; i++) {
    for (let j = i + 1; j < pieces.length; j++) if (pieces[i]! > pieces[j]!) parity ^= 1;
  }
  return parity;
}

/** Uniform legal cubie state conditional on the four D-cross edges being solved. */
export function randomCrossPattern(kpuzzle: KPuzzle, random: RandomInt = randomInt): KPattern {
  const data = structuredClone(kpuzzle.defaultPattern().patternData);
  const corners = shuffled(8, random);
  const edges = shuffled(8, random);
  if (parity(corners) !== parity(edges)) [edges[6], edges[7]] = [edges[7]!, edges[6]!];
  data.CORNERS!.pieces = corners;
  const cornerOrientation = Array.from({ length: 7 }, () => random(3));
  cornerOrientation.push((3 - (cornerOrientation.reduce((sum, ori) => sum + ori, 0) % 3)) % 3);
  data.CORNERS!.orientation = cornerOrientation;
  const freeEdges = [0, 1, 2, 3, 8, 9, 10, 11];
  let flip = 0;
  for (let i = 0; i < freeEdges.length; i++) {
    const pos = freeEdges[i]!;
    data.EDGES!.pieces[pos] = freeEdges[edges[i]!]!;
    const ori = i === freeEdges.length - 1 ? flip : random(2);
    data.EDGES!.orientation[pos] = ori;
    flip ^= ori;
  }
  return new KPattern(kpuzzle, data);
}

export async function crossSolvedScramble(): Promise<string> {
  const kpuzzle = await cube3x3x3.kpuzzle();
  // Solve in cubing.js's unrotated frame, then execute the inverse in the user's
  // white-down frame. Geometric moves are independent of sticker colours.
  const target = randomCrossPattern(kpuzzle);
  const solution = await experimentalSolve3x3x3IgnoringCenters(target);
  const scramble = normalizeScrambleNotation(solution.invert());
  const reproduced = kpuzzle.defaultPattern().applyAlg(scramble);
  for (const orbit of ["CORNERS", "EDGES"]) {
    if (
      JSON.stringify(reproduced.patternData[orbit]) !== JSON.stringify(target.patternData[orbit])
    ) {
      throw new Error("Generated scramble does not reproduce the requested random state");
    }
  }
  if (!hasWhiteCross(whiteDownSolved(kpuzzle).applyAlg(scramble)))
    throw new Error("Generated scramble does not leave the white cross solved");
  return scramble.toString();
}
