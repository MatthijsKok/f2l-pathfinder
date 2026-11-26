import { Alg, Move } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";

/** Use standard 3x3 notation without cancelling or combining scramble moves. */
export function normalizeScrambleNotation(alg: Alg): Alg {
  return alg.experimentalSimplify({
    cancel: { directional: "none", puzzleSpecificModWrap: "canonical-centered" },
    puzzleLoader: cube3x3x3,
  });
}

/** Literal execution order, without cancelling moves or combining turns. */
export function executionMoves(alg: string): Move[] {
  const moves: Move[] = [];
  for (const node of new Alg(alg).experimentalExpand()) {
    if (!(node instanceof Move)) throw new Error(`Expected only moves in ${alg}`);
    moves.push(node);
  }
  return moves;
}

/** Reflect notation geometrically, without adding any rotation moves. */
export function mirrorAlg(alg: string, plane: "LR" | "FB"): string {
  const swapped: Record<string, string> =
    plane === "LR"
      ? { R: "L", L: "R", r: "l", l: "r", Rw: "Lw", Lw: "Rw" }
      : { F: "B", B: "F", f: "b", b: "f", Fw: "Bw", Bw: "Fw" };
  const unchangedDirection = new Set(plane === "LR" ? ["M", "x"] : ["S", "z"]);
  return executionMoves(alg)
    .map((node) => {
      const family = node.family;
      const amount = unchangedDirection.has(family) ? node.amount : -node.amount;
      return new Move(swapped[family] ?? family, amount === -2 ? 2 : amount).toString();
    })
    .join(" ");
}
