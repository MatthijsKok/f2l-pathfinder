import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";
import { cube3x3x3 } from "cubing/puzzles";
import type { F2LCase, F2LCatalog, PreferredAlgorithm, Slot } from "../src/core/catalog.ts";
import { prepareCatalog } from "../src/core/cube.ts";
import { mirrorAlg } from "../src/core/notation.ts";
import { savePreparedCatalog } from "./prepare-f2l.ts";
import { readPageData, readLiveTopAlgorithm } from "./source-page.ts";

const { values } = parseArgs({
  options: {
    case: { type: "string" },
    output: { type: "string" },
  },
});
const base = "https://speedcube.quest/algorithms/3x3/f2l";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();

  async function discoverCases() {
    const response = await fetch(base, { signal: AbortSignal.timeout(45_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status} for the overview`);
    const codes = await page.evaluate(
      (html) => {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const codeLinks = doc
          .querySelectorAll("a[href]")
          .values()
          .map(
            (a) => /^\/algorithms\/3x3\/f2l\/([a-z]{2})$/.exec(a.getAttribute("href") ?? "")?.[1],
          )
          .filter((code) => code !== undefined);
        return [...new Set(codeLinks)].sort();
      },
      await response.text(),
    );
    if (codes.length < 167)
      throw new Error(`Only found ${codes.length} cases; source overview may have changed`);
    return codes;
  }
  const selected = values.case ? [values.case.toLowerCase()] : await discoverCases();

  async function openSlot(code: string, slot: "FR" | "BR") {
    const caseUrl = `${base}/${code}`;
    const slotUrl = `${caseUrl}?slot=${slot.toLowerCase()}`;
    await page.mouse.move(0, 0);
    await delay(250);
    // SSR always renders FR. Hydration is necessary for the actual back-slot ranking.
    await page.goto(slotUrl, {
      waitUntil: "networkidle",
      timeout: 45_000,
    });
    await page
      .locator('[aria-label="Pick a slot"]')
      .first()
      .locator(`[role="radio"][aria-checked="true"][data-value="${slot}"]`)
      .waitFor({ state: "attached" });
    return slot === "FR" ? caseUrl : slotUrl;
  }

  const cases: F2LCase[] = [];
  const dates = new Set<string>();
  for (const [index, code] of selected.entries()) {
    const frontUrl = await openSlot(code, "FR");
    const { selected: entry, selectedSetup, algDataDate } = readPageData(await page.content());
    if (entry.code.toLowerCase() !== code) throw new Error(`Wrong case returned for ${code}`);
    dates.add(algDataDate);
    const FR = await readLiveTopAlgorithm(page, frontUrl);
    const backUrl = await openSlot(code, "BR");
    const BR = await readLiveTopAlgorithm(page, backUrl);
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
      ...entry,
      setup: selectedSetup,
      algDataDate,
      slots: { FR, FL: mirrored(FR, "FR", "FL"), BR, BL: mirrored(BR, "BR", "BL") },
    });
    console.log(
      `[${index + 1}/${selected.length}] ${entry.code}: FR ${FR ? `${FR.etm} ETM` : "no algorithms"}, BR ${BR ? `${BR.etm} ETM` : "no algorithms"}`,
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
