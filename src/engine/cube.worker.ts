import { expose } from "comlink";
import { cube3x3x3 } from "cubing/puzzles";
import { setSearchDebug } from "cubing/search";
import { crossSolvedScramble } from "../core/scramble.ts";

setSearchDebug({
  logPerf: false,
  scramblePrefetchLevel: "none",
  prioritizeEsbuildWorkaroundForWorkerInstantiation: true,
});
const kpuzzlePromise = cube3x3x3.kpuzzle();

const engine = {
  generate: async () => crossSolvedScramble(await kpuzzlePromise),
};

export type CubeEngine = typeof engine;

expose(engine);
