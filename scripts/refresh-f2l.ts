import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";
import { cube3x3x3 } from "cubing/puzzles";
import type { F2LCase, F2LCatalog, PreferredAlgorithm, Slot } from "../src/core/catalog.ts";
import { prepareCatalog } from "../src/core/cube.ts";
import { executionMoves, mirrorAlg } from "../src/core/notation.ts";
import { savePreparedCatalog } from "./prepare-f2l.ts";
import { readPageData, readLiveTopAlgorithm } from "./source-page.ts";

const { values } = parseArgs({
  options: {
    case: { type: "string" },
    output: { type: "string" },
    resume: { type: "boolean", default: false },
  },
});
const base = "https://speedcube.quest/algorithms/3x3/f2l";
const cache = resolve(".cache/f2l-source");
await mkdir(cache, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const response = await fetch(base, { signal: AbortSignal.timeout(45_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status} for the overview`);
  const codes = await page.evaluate(
    (html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      return [
        ...new Set(
          doc
            .querySelectorAll("a[href]")
            .values()
            .map(
              (a) => /^\/algorithms\/3x3\/f2l\/([a-z]{2})$/.exec(a.getAttribute("href") ?? "")?.[1],
            )
            .filter((code) => code !== undefined),
        ),
      ].sort();
    },
    await response.text(),
  );
  if (codes.length < 167)
    throw new Error(`Only found ${codes.length} cases; source overview may have changed`);
  const requestedCase = values.case?.toLowerCase();
  const selected = requestedCase ? codes.filter((code) => code === requestedCase) : codes;
  if (!selected.length) throw new Error(`Unknown case ${values.case}`);

  async function scrapeSlot(code: string, slot: "FR" | "BR") {
    const url = `${base}/${code}${slot === "FR" ? "" : "?slot=br"}`;
    const file = resolve(cache, `${code}-${slot.toLowerCase()}.preferred.json`);
    if (values.resume) {
      try {
        const cached = JSON.parse(await readFile(file, "utf8")) as {
          data: ReturnType<typeof readPageData>;
          algorithm: PreferredAlgorithm | null;
        };
        if (
          cached.data.selected.code.toLowerCase() !== code ||
          (cached.algorithm && executionMoves(cached.algorithm.alg).length !== cached.algorithm.etm)
        ) {
          throw new Error(`Invalid cached data for ${code}/${slot}; rerun without --resume`);
        }
        return cached;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
    await page.mouse.move(0, 0);
    await delay(250);
    // SSR always renders FR. Hydration is necessary for the actual back-slot ranking.
    await page.goto(`${base}/${code}?slot=${slot.toLowerCase()}`, {
      waitUntil: "networkidle",
      timeout: 45_000,
    });
    await page
      .locator('[aria-label="Pick a slot"]')
      .first()
      .locator(`[role="radio"][aria-checked="true"][data-value="${slot}"]`)
      .waitFor({ state: "attached" });
    const data = readPageData(await page.content());
    const algorithm = await readLiveTopAlgorithm(page, url);
    const result = { data, algorithm };
    await writeFile(file, `${JSON.stringify(result, null, 2)}\n`);
    return result;
  }

  const cases: F2LCase[] = [];
  const dates = new Set<string>();
  for (const [index, code] of selected.entries()) {
    const front = await scrapeSlot(code, "FR");
    const back = await scrapeSlot(code, "BR");
    if (
      front.data.selected.code.toLowerCase() !== code ||
      back.data.selected.code !== front.data.selected.code ||
      front.data.algDataDate !== back.data.algDataDate
    ) {
      throw new Error(`Wrong case or inconsistent source dates returned for ${code}`);
    }
    dates.add(front.data.algDataDate);
    dates.add(back.data.algDataDate);
    const FR = front.algorithm;
    const BR = back.algorithm;
    // Default Pro ranking pools left/right usage. Mirror geometrically, without
    // adding rotation costs, and retain separate front/back selections.
    const mirrored = (
      alg: PreferredAlgorithm | null,
      from: Slot,
      slot: Slot,
    ): PreferredAlgorithm | null =>
      alg
        ? {
            ...alg,
            alg: mirrorAlg(alg.alg, "LR"),
            auf: mirrorAlg(alg.auf, "LR"),
            sourceUrl: `${base}/${code}?slot=${slot.toLowerCase()}`,
            mirroredFrom: from,
          }
        : null;
    cases.push({
      ...front.data.selected,
      setup: front.data.selectedSetup,
      algDataDate: front.data.algDataDate,
      slots: { FR, FL: mirrored(FR, "FR", "FL"), BR, BL: mirrored(BR, "BR", "BL") },
    });
    console.log(
      `[${index + 1}/${selected.length}] ${front.data.selected.code}: FR ${FR ? `${FR.etm} ETM` : "no algorithms"}, BR ${BR ? `${BR.etm} ETM` : "no algorithms"}`,
    );
  }
  // Verify costs, all four orientations, cross preservation and the actual source
  // case's corner/edge preconditions before atomically replacing a good snapshot.
  const prepared = prepareCatalog(await cube3x3x3.kpuzzle(), cases);
  const sourceDataDates = [...dates].sort();
  const catalog: F2LCatalog = {
    schemaVersion: 1,
    fetchedAt: new Date().toISOString(),
    algDataDate: sourceDataDates.at(-1)!,
    sourceDataDates,
    source: base,
    ranking:
      "First rendered Pro usage row; mirror slots pooled, front/back separate; default reductions enabled",
    metric: "Displayed ETM, excluding separate AUF; U, U2, U' each cost 1 separately",
    cases,
  };
  if (values.case && !values.output) console.log(JSON.stringify(catalog, null, 2));
  else {
    const output = resolve(values.output ?? "src/data/f2l.json");
    await mkdir(dirname(output), { recursive: true });
    await writeFile(`${output}.tmp`, `${JSON.stringify(catalog, null, 2)}\n`);
    await rename(`${output}.tmp`, output);
    if (output === resolve("src/data/f2l.json")) await savePreparedCatalog(prepared);
    console.log(`Saved ${cases.length} validated cases to ${output}`);
  }
} finally {
  await browser.close();
}
