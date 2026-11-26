import { cube3x3x3 } from "cubing/puzzles";
import {
  hasWhiteCross,
  loadF2LModel,
  type PreparedCatalog,
  whiteDownSolved,
} from "../core/cube.ts";
import { shortestPath } from "../core/search.ts";
import preparedJson from "../data/f2l.prepared.json";

const models = new Map<boolean, ReturnType<typeof loadF2LModel>>();

export async function solveBestPath(scramble: string, advanced: boolean) {
  const kpuzzle = await cube3x3x3.kpuzzle();
  const initial = whiteDownSolved(kpuzzle).applyAlg(scramble);
  if (!hasWhiteCross(initial)) throw new Error("The initial white cross is not solved");
  const model = models.getOrInsertComputed(advanced, () =>
    loadF2LModel(kpuzzle, preparedJson as PreparedCatalog, advanced),
  );
  return shortestPath(model.problem, model.stateFromPattern(initial), {
    maxExpanded: 750_000,
    maxDurationMs: 30_000,
  });
}
