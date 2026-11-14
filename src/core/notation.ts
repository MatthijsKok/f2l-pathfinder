import { Alg, Move } from "cubing/alg";
import { cube3x3x3 } from "cubing/puzzles";

/** Use standard 3x3 notation without cancelling or combining scramble moves. */
export function normalizeScrambleNotation(alg: string): string {
  return new Alg(alg)
    .experimentalSimplify({
      cancel: { directional: "none", puzzleSpecificModWrap: "canonical-centered" },
      puzzleLoader: cube3x3x3,
    })
    .toString();
}

/** Execution turn metric: each written move, including rotations, costs one. */
export function executionTurns(alg: string): number {
  let count = 0;
  for (const node of new Alg(alg).experimentalExpand()) {
    if (!(node instanceof Move)) throw new Error(`Expected only moves in ${alg}`);
    count++;
  }
  return count;
}

/** Reflect notation geometrically, without adding any rotation moves. */
export function mirrorAlg(alg: string, plane: "LR" | "FB"): string {
  const swapped: Record<string, string> =
    plane === "LR"
      ? { R: "L", L: "R", r: "l", l: "r", Rw: "Lw", Lw: "Rw" }
      : { F: "B", B: "F", f: "b", b: "f", Fw: "Bw", Bw: "Fw" };
  const unchangedDirection = new Set(plane === "LR" ? ["M", "x"] : ["S", "z"]);
  return Iterator.from(new Alg(alg).experimentalExpand())
    .map((node) => {
      if (!(node instanceof Move)) throw new Error("Only move algorithms can be mirrored");
      const family = node.family;
      const amount = unchangedDirection.has(family) ? node.amount : -node.amount;
      return new Move(swapped[family] ?? family, amount === -2 ? 2 : amount).toString();
    })
    .toArray()
    .join(" ");
}
