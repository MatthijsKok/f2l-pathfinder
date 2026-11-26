import { KPattern } from "cubing/kpuzzle";
import type { KPuzzle } from "cubing/kpuzzle";
import { cube3x3x3 } from "cubing/puzzles";
import { experimentalSolve3x3x3IgnoringCenters } from "cubing/search";
import { normalizeScrambleNotation } from "./notation.ts";

const randomInt = (upper: number) => Math.floor(Math.random() * upper);

function shuffled(size: number): number[] {
  const result = Array.from({ length: size }, (_, i) => i);
  for (let i = size - 1; i > 0; i--) {
    const j = randomInt(i + 1);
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

/** Random legal cubie state with the four D-cross edges solved. */
export function randomCrossPattern(kpuzzle: KPuzzle): KPattern {
  const data = structuredClone(kpuzzle.defaultPattern().patternData);
  const corners = shuffled(8);
  const edges = shuffled(8);
  if (parity(corners) !== parity(edges)) [edges[6], edges[7]] = [edges[7]!, edges[6]!];
  data.CORNERS!.pieces = corners;
  const cornerOrientation = Array.from({ length: 7 }, () => randomInt(3));
  cornerOrientation.push((3 - (cornerOrientation.reduce((sum, ori) => sum + ori, 0) % 3)) % 3);
  data.CORNERS!.orientation = cornerOrientation;
  const freeEdges = [0, 1, 2, 3, 8, 9, 10, 11];
  let flip = 0;
  for (let i = 0; i < freeEdges.length; i++) {
    const pos = freeEdges[i]!;
    data.EDGES!.pieces[pos] = freeEdges[edges[i]!]!;
    const ori = i === freeEdges.length - 1 ? flip : randomInt(2);
    data.EDGES!.orientation[pos] = ori;
    flip ^= ori;
  }
  return new KPattern(kpuzzle, data);
}

export async function scrambleForPattern(target: KPattern): Promise<string> {
  // Solve in cubing.js's unrotated frame, then execute the inverse in the user's
  // white-down frame. Geometric moves are independent of sticker colours.
  const solution = await experimentalSolve3x3x3IgnoringCenters(target);
  return normalizeScrambleNotation(solution.invert()).toString();
}

export async function crossSolvedScramble(): Promise<string> {
  return scrambleForPattern(randomCrossPattern(await cube3x3x3.kpuzzle()));
}
