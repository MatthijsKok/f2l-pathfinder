import { cube3x3x3 } from "cubing/puzzles";
import { setSearchDebug } from "cubing/search";
import catalogJson from "../data/f2l.json";
import type { F2LCatalog } from "../core/catalog.ts";
import { createF2LModel, hasWhiteCross, whiteDownSolved } from "../core/cube.ts";
import { crossSolvedScramble } from "../core/scramble.ts";
import { normalizeScrambleNotation } from "../core/notation.ts";
import { shortestPath } from "../core/search.ts";
import type { EngineRequest, EngineResponse } from "./messages.ts";

const catalog = catalogJson as F2LCatalog;
const port = self as unknown as Pick<Worker, "postMessage" | "onmessage">;
const send = (response: EngineResponse) => port.postMessage(response);
setSearchDebug({
  logPerf: false,
  scramblePrefetchLevel: "none",
  prioritizeEsbuildWorkaroundForWorkerInstantiation: true,
});
const kpuzzlePromise = cube3x3x3.kpuzzle();
const models = new Map<boolean, ReturnType<typeof createF2LModel>>();

port.onmessage = async ({ data }: MessageEvent<EngineRequest>) => {
  if (!data || !Number.isInteger(data.id) || (data.type !== "scramble" && data.type !== "solve"))
    return;
  try {
    const kpuzzle = await kpuzzlePromise;
    if (data.type === "scramble") {
      let scramble: string;
      if (data.preset !== undefined) {
        if (data.preset.length > 5000) throw new Error("Scramble is too long");
        scramble = normalizeScrambleNotation(data.preset);
        if (!hasWhiteCross(whiteDownSolved(kpuzzle).applyAlg(scramble)))
          throw new Error("This scramble does not leave the white cross solved");
      } else scramble = await crossSolvedScramble(kpuzzle);
      send({ id: data.id, type: "scramble", scramble });
      return;
    }
    const initial = whiteDownSolved(kpuzzle).applyAlg(data.scramble);
    if (!hasWhiteCross(initial)) throw new Error("The initial white cross is not solved");
    let model = models.get(data.advanced);
    if (!model) {
      model = createF2LModel(
        kpuzzle,
        catalog.cases.filter((entry) => data.advanced || entry.basic),
      );
      models.set(data.advanced, model);
    }
    const started = performance.now();
    const result = shortestPath(model.problem, model.stateFromPattern(initial), {
      maxExpanded: 750_000,
      maxDurationMs: 30_000,
      onProgress: (expanded) => send({ id: data.id, type: "progress", expanded }),
    });
    send({ id: data.id, type: "result", result, elapsedMs: performance.now() - started });
  } catch (error) {
    console.error(error instanceof Error ? error.stack : error);
    send({
      id: data.id,
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
