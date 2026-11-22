import { expose, releaseProxy, type ProxyMarked, type Remote } from "comlink";
import { cube3x3x3 } from "cubing/puzzles";
import { setSearchDebug } from "cubing/search";
import {
  hasWhiteCross,
  loadF2LModel,
  type PreparedCatalog,
  whiteDownSolved,
} from "../core/cube.ts";
import { normalizeScrambleNotation } from "../core/notation.ts";
import { crossSolvedScramble } from "../core/scramble.ts";
import { shortestPath } from "../core/search.ts";
import preparedJson from "../data/f2l.prepared.json";

const catalog = preparedJson as PreparedCatalog;
setSearchDebug({
  logPerf: false,
  scramblePrefetchLevel: "none",
  prioritizeEsbuildWorkaroundForWorkerInstantiation: true,
});
const kpuzzlePromise = cube3x3x3.kpuzzle();
const models = new Map<boolean, ReturnType<typeof loadF2LModel>>();

type ProgressCallback = ((expanded: number) => void) & ProxyMarked;

const engine = {
  generate: async (preset?: string): Promise<string> => {
    const kpuzzle = await kpuzzlePromise;
    if (preset === undefined) return crossSolvedScramble(kpuzzle);
    if (preset.length > 5000) throw new Error("Scramble is too long");
    const scramble = normalizeScrambleNotation(preset);
    if (!hasWhiteCross(whiteDownSolved(kpuzzle).applyAlg(scramble)))
      throw new Error("This scramble does not leave the white cross solved");
    return scramble;
  },

  solve: async (scramble: string, advanced: boolean, onProgress: Remote<ProgressCallback>) => {
    try {
      const kpuzzle = await kpuzzlePromise;
      const initial = whiteDownSolved(kpuzzle).applyAlg(scramble);
      if (!hasWhiteCross(initial)) throw new Error("The initial white cross is not solved");
      const model = models.getOrInsertComputed(advanced, () =>
        loadF2LModel(kpuzzle, catalog, advanced),
      );
      return shortestPath(model.problem, model.stateFromPattern(initial), {
        maxExpanded: 750_000,
        maxDurationMs: 30_000,
        onProgress: (expanded) => {
          void onProgress(expanded);
        },
      });
    } finally {
      onProgress[releaseProxy]();
    }
  },
};

export type CubeEngine = typeof engine;

expose(engine);
