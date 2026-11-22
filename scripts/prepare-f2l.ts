import { rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { cube3x3x3 } from "cubing/puzzles";
import type { F2LCatalog } from "../src/core/catalog.ts";
import { prepareCatalog, type PreparedCatalog } from "../src/core/cube.ts";

export async function savePreparedCatalog(prepared: PreparedCatalog) {
  const output = fileURLToPath(new URL("../src/data/f2l.prepared.json", import.meta.url));
  await writeFile(`${output}.tmp`, `${JSON.stringify(prepared)}\n`);
  await rename(`${output}.tmp`, output);
}

if (import.meta.main) {
  const { default: source } = await import("../src/data/f2l.json", { with: { type: "json" } });
  const prepared = prepareCatalog(await cube3x3x3.kpuzzle(), (source as F2LCatalog).cases);
  await savePreparedCatalog(prepared);
  console.log(
    `Prepared ${prepared.caseMoves.length} case/slot algorithms and ${prepared.uMoves.length} U turns.`,
  );
}
