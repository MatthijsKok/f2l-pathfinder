import { cube3x3x3 } from "cubing/puzzles";
import { hasWhiteCross, solvedSlots, whiteDownSolved } from "../core/cube.ts";

const solved = whiteDownSolved(await cube3x3x3.kpuzzle());

export function inspectCube(scramble: string, prefix: string) {
  const pattern = solved.applyAlg(`${scramble} ${prefix}`);
  return {
    pairCount: solvedSlots(pattern).length,
    cross: hasWhiteCross(pattern),
  };
}
