import type { KPuzzle } from "cubing/kpuzzle";
import { cube3x3x3 } from "cubing/puzzles";
import { useEffect, useMemo, useState } from "react";
import { inspectCube } from "./cube-inspection.ts";
import type { CubeInspection } from "./cube-inspection.ts";

type PuzzleLoad =
  | { status: "loading" }
  | { status: "ready"; kpuzzle: KPuzzle }
  | { status: "error"; message: string };

export type CubeInspectionState =
  | CubeInspection
  | { status: "waiting" | "loading" }
  | { status: "error"; message: string };

export function useCubeInspection(scramble: string | null, prefix: string): CubeInspectionState {
  const [puzzle, setPuzzle] = useState<PuzzleLoad>({ status: "loading" });
  useEffect(() => {
    let disposed = false;
    void cube3x3x3.kpuzzle().then(
      (kpuzzle) => {
        if (!disposed) setPuzzle({ status: "ready", kpuzzle });
      },
      (error: unknown) => {
        if (!disposed) {
          setPuzzle({
            status: "error",
            message: `Could not load cube state: ${error instanceof Error ? error.message : String(error)}`,
          });
        }
      },
    );
    return () => {
      disposed = true;
    };
  }, []);
  return useMemo<CubeInspectionState>(() => {
    if (scramble === null) return { status: "waiting" };
    if (puzzle.status !== "ready") return puzzle;
    try {
      return inspectCube(puzzle.kpuzzle, scramble, prefix);
    } catch (error) {
      return {
        status: "error",
        message: `Could not inspect cube state: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }, [puzzle, scramble, prefix]);
}
