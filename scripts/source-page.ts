import type { Page } from "@playwright/test";
import type { PreferredAlgorithm } from "../src/core/catalog.ts";

/** Read just the case metadata from React Router's server-rendered reference table. */
export function readPageData(html: string) {
  const match = /\.enqueue\(("(?:[^"\\]|\\.)*")\)/.exec(html);
  if (!match) throw new Error("Source page no longer contains a server data stream");
  const stream: string = JSON.parse(match[1]!);
  const entries: unknown[] = JSON.parse(stream.split("\n")[0]!);
  // Each object property is encoded as { _<key index>: <value index> }.
  function field(record: unknown, name: string): unknown {
    for (const [key, ref] of Object.entries(record as Record<string, number>)) {
      if (entries[Number(key.slice(1))] === name) return entries[ref];
    }
    throw new Error(`Missing source field: ${name}`);
  }
  const route = field(field(entries[0], "loaderData"), "routes/algorithms/f2lDb");
  const selected = field(route, "selected");
  const code = field(selected, "code");
  const name = field(selected, "name");
  const basic = field(selected, "basic");
  const selectedSetup = field(route, "selectedSetup");
  const algDataDate = field(route, "algDataDate");
  if (
    typeof code !== "string" ||
    !/^[A-Z][a-z]$/.test(code) ||
    typeof name !== "string" ||
    typeof basic !== "boolean" ||
    typeof selectedSetup !== "string" ||
    typeof algDataDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(algDataDate)
  ) {
    throw new Error("Source case metadata changed; refusing to replace the catalog");
  }
  return { selected: { code, name, basic }, selectedSetup, algDataDate };
}

/** Read the first rendered Pro row and the exact algorithm it loads into TwistyPlayer.
 * Rotation chips hide notation in the DOM, and folded reductions change endings;
 * the player's public model is the authoritative expanded, executable sequence.
 */
export async function readLiveTopAlgorithm(
  page: Page,
  sourceUrl: string,
): Promise<PreferredAlgorithm | null> {
  if (
    (await page.locator("tr[data-alg-row]").count()) === 0 &&
    (await page
      .getByText(/^0 Algorithms/)
      .first()
      .isVisible())
  ) {
    return null;
  }
  const cell = page.locator("tr[data-alg-row]").first().locator("[data-alg-cell]");
  await cell.waitFor({ state: "visible" });
  await cell.locator(".sa-run, .sa-move, [data-scrub-post]").first().waitFor({ state: "attached" });
  const finish = cell.locator("[data-scrub-post]").first();
  if (await finish.count()) {
    await finish.click();
  } else {
    await cell.locator(".sa-run, .sa-move").first().click();
  }
  await page.locator("twisty-player").first().waitFor({ state: "attached" });

  const parsed = await page.evaluate(async () => {
    const table = document
      .querySelectorAll("table")
      .values()
      .find((t) => t.querySelector("thead")?.textContent?.includes("ETM"));
    const headers = [...(table?.querySelectorAll("thead th") ?? [])];
    const metricIndex = headers.findIndex((cell) => cell.textContent?.trim() === "ETM");
    const row = table?.querySelector<HTMLTableRowElement>("tbody tr[data-alg-row]");
    const cellInner = row?.querySelector<HTMLTableCellElement>("[data-alg-cell]");
    const player = document.querySelector("twisty-player") as
      | (HTMLElement & {
          experimentalModel: { alg: { get(): Promise<{ alg: { toString(): string } }> } };
        })
      | null;
    if (!row || !cellInner || metricIndex < 0 || !player) {
      throw new Error("Source algorithm table/player changed");
    }
    const alg = (await player.experimentalModel.alg.get()).alg.toString();
    return {
      alg,
      auf: row.cells[cellInner.cellIndex - 1]?.textContent?.trim() ?? "",
      etm: Number(row.cells[metricIndex]?.textContent?.trim()),
      proUses: Number(
        row.querySelector('[aria-label="Pro usage details"]')?.textContent?.trim() || 0,
      ),
    };
  });
  return { ...parsed, sourceUrl };
}
