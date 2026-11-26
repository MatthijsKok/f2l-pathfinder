import type { KPuzzle } from "cubing/kpuzzle";
import { hasWhiteCross, solvedSlots, whiteDownSolved } from "../core/cube.ts";

export interface CubeInspection {
  status: "ready";
  pairCount: number;
  cross: boolean;
}

/** Inspect a playback position; invalid notation and unexpected model errors propagate. */
export function inspectCube(kpuzzle: KPuzzle, scramble: string, prefix: string): CubeInspection {
  const pattern = whiteDownSolved(kpuzzle).applyAlg(`${scramble} ${prefix}`);
  return {
    status: "ready",
    pairCount: solvedSlots(pattern).length,
    cross: hasWhiteCross(pattern),
  };
}
