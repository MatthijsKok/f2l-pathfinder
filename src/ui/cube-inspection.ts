import type { KPuzzle } from "cubing/kpuzzle";
import { hasWhiteCross, solvedSlots, tryReferenceFor, whiteDownSolved } from "../core/cube.ts";

export type CubeInspection =
  | { status: "ready"; pairCount: number; cross: boolean }
  | { status: "orientation-change" };

/** Inspect a playback position; invalid notation and unexpected model errors propagate. */
export function inspectCube(kpuzzle: KPuzzle, scramble: string, prefix: string): CubeInspection {
  const pattern = whiteDownSolved(kpuzzle).applyAlg(`${scramble} ${prefix}`);
  if (tryReferenceFor(pattern) === null) return { status: "orientation-change" };
  return {
    status: "ready",
    pairCount: solvedSlots(pattern).length,
    cross: hasWhiteCross(pattern),
  };
}
