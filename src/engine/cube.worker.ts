import { expose } from "comlink";
import { cube3x3x3 } from "cubing/puzzles";
import { setSearchDebug } from "cubing/search";
import { hasWhiteCross, whiteDownSolved } from "../core/cube.ts";
import { normalizeScrambleNotation } from "../core/notation.ts";
import { crossSolvedScramble } from "../core/scramble.ts";

setSearchDebug({
  logPerf: false,
  scramblePrefetchLevel: "none",
  prioritizeEsbuildWorkaroundForWorkerInstantiation: true,
});
const kpuzzlePromise = cube3x3x3.kpuzzle();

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
};

export type CubeEngine = typeof engine;

expose(engine);
