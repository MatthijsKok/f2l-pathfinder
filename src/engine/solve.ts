import { cube3x3x3 } from "cubing/puzzles";
import { loadF2LModel, type PreparedCatalog, whiteDownSolved } from "../core/cube.ts";
import { shortestPath } from "../core/search.ts";
import preparedJson from "../data/f2l.prepared.json";

export async function solveBestPath(scramble: string, advanced: boolean) {
  const kpuzzle = await cube3x3x3.kpuzzle();
  const initial = whiteDownSolved(kpuzzle).applyAlg(scramble);
  const model = loadF2LModel(kpuzzle, preparedJson as PreparedCatalog, advanced);
  return shortestPath(model.problem, model.stateFromPattern(initial), {
    maxExpanded: 750_000,
  });
}
