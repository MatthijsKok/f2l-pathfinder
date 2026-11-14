import { expose, releaseProxy, type ProxyMarked, type Remote } from "comlink";
import { cube3x3x3 } from "cubing/puzzles";
import { setSearchDebug } from "cubing/search";
import type { F2LCatalog } from "../core/catalog.ts";
import { createF2LModel, hasWhiteCross, whiteDownSolved } from "../core/cube.ts";
import { normalizeScrambleNotation } from "../core/notation.ts";
import { crossSolvedScramble } from "../core/scramble.ts";
import { shortestPath } from "../core/search.ts";
import catalogJson from "../data/f2l.json";

const catalog = catalogJson as F2LCatalog;
setSearchDebug({
  logPerf: false,
  scramblePrefetchLevel: "none",
  prioritizeEsbuildWorkaroundForWorkerInstantiation: true,
});
const kpuzzlePromise = cube3x3x3.kpuzzle();
const models = new Map<boolean, ReturnType<typeof createF2LModel>>();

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
      const model = models.getOrInsertComputed(advanced, (advanced) =>
        createF2LModel(
          kpuzzle,
          catalog.cases.filter((entry) => advanced || entry.basic),
        ),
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
