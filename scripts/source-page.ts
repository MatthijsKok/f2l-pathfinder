import type { Page } from "@playwright/test";
import type { PreferredAlgorithm } from "../src/core/catalog.ts";
import { executionMoves } from "../src/core/notation.ts";

/** Read the JSON reference table in React Router's server-rendered page, never eval JS. */
export function readPageData(html: string): {
  selected: { code: string; name: string; basic: boolean };
  selectedSetup: string;
  algDataDate: string;
} {
  const match = /\.enqueue\(("(?:[^"\\]|\\.)*")\)/.exec(html);
  if (!match) throw new Error("Source page no longer contains a server data stream");
  const stream: string = JSON.parse(match[1]!);
  const entries: unknown[] = JSON.parse(stream.split("\n")[0]!);
  const memo = new Map<number, unknown>();
  function decode(index: number): unknown {
    if (index === -5) return null;
    if (index < 0) return undefined;
    if (!Number.isInteger(index) || index >= entries.length)
      throw new Error("Invalid data reference");
    if (memo.has(index)) return memo.get(index);
    const value = entries[index];
    if (Array.isArray(value)) {
      const result: unknown[] = [];
      memo.set(index, result);
      for (const ref of value) result.push(typeof ref === "number" ? decode(ref) : ref);
      return result;
    }
    if (value !== null && typeof value === "object") {
      const result: Record<string, unknown> = Object.create(null);
      memo.set(index, result);
      for (const [key, ref] of Object.entries(value)) {
        const name = decode(Number(key.slice(1)));
        if (!key.startsWith("_") || typeof name !== "string" || typeof ref !== "number") {
          throw new Error("Unrecognized source data encoding");
        }
        result[name] = decode(ref);
      }
      return result;
    }
    return value;
  }
  const root = decode(0) as { loaderData?: Record<string, unknown> };
  const data = root.loaderData?.["routes/algorithms/f2lDb"] as ReturnType<typeof readPageData>;
  if (
    !data ||
    !/^[A-Z][a-z]$/.test(data.selected?.code) ||
    typeof data.selected.name !== "string" ||
    typeof data.selected.basic !== "boolean" ||
    typeof data.selectedSetup !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(data.algDataDate)
  ) {
    throw new Error("Source case metadata changed; refusing to replace the catalog");
  }
  return {
    selected: { code: data.selected.code, name: data.selected.name, basic: data.selected.basic },
    selectedSetup: data.selectedSetup,
    algDataDate: data.algDataDate,
  };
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
  if (await finish.count()) await finish.click();
  else await cell.locator(".sa-run, .sa-move").first().click();
  await page.locator("twisty-player").first().waitFor({ state: "attached" });
  const parsed = await page.evaluate(async () => {
    const table = document
      .querySelectorAll("table")
      .values()
      .find((table) => table.querySelector("thead")?.textContent?.includes("ETM"));
    const headers = [...(table?.querySelectorAll("thead th") ?? [])];
    const metricIndex = headers.findIndex((cell) => cell.textContent?.trim() === "ETM");
    const row = table?.querySelector<HTMLTableRowElement>("tbody tr[data-alg-row]");
    const cell = row?.querySelector<HTMLTableCellElement>("[data-alg-cell]");
    const player = document.querySelector("twisty-player") as
      | (HTMLElement & {
          experimentalModel: { alg: { get(): Promise<{ alg: { toString(): string } }> } };
        })
      | null;
    if (!row || !cell || metricIndex < 0 || !player)
      throw new Error("Source algorithm table/player changed");
    const alg = (await player.experimentalModel.alg.get()).alg.toString();
    return {
      alg,
      auf: row.cells[cell.cellIndex - 1]?.textContent?.trim() ?? "",
      etm: Number(row.cells[metricIndex]?.textContent?.trim()),
      proUses: Number(
        row.querySelector('[aria-label="Pro usage details"]')?.textContent?.trim() || 0,
      ),
    };
  });
  if (
    !parsed.alg ||
    !Number.isInteger(parsed.etm) ||
    parsed.etm <= 0 ||
    executionMoves(parsed.alg).length !== parsed.etm
  ) {
    throw new Error(
      `Displayed ETM does not match player algorithm at ${sourceUrl}: ${JSON.stringify(parsed)}`,
    );
  }
  return { ...parsed, sourceUrl };
}
