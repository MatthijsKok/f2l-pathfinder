import { expect, test } from "@playwright/test";
import { cube3x3x3 } from "cubing/puzzles";
import type { TwistyPlayer } from "cubing/twisty";
import { whiteDownSolved } from "../../src/core/cube.ts";

test("uses the local catalog, calculates a path, and shows a selectable final state", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("https://speedcube.quest/**", (route) => route.abort());
  await page.goto(`/?scramble=${encodeURIComponent("R U' R'")}`);
  await expect(page.getByTestId("scramble")).toHaveText("R U' R'");
  await page.getByRole("button", { name: "Calculate best path" }).click();
  await expect(page.getByTestId("path-cost")).toHaveText("3 ETM");
  await expect(page.getByText(/1 case applications · 0 U turns/)).toBeVisible();
  const move = page.getByRole("button", { name: "Move 1: R", exact: true });
  await move.click();
  await expect(move).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("cube-caption")).toContainText("After R");
  await expect(page.locator("twisty-player")).toHaveCount(1);
  // TwistyPlayer uses closed shadow DOM; inspect its public canvas API.
  await expect
    .poll(() =>
      page
        .locator("twisty-player")
        .evaluate(async (element) =>
          Math.max(
            0,
            ...[...(await (element as TwistyPlayer).experimentalCurrentCanvases())].map(
              (canvas) => canvas.height,
            ),
          ),
        ),
    )
    .toBeGreaterThan(100);
  const base = whiteDownSolved(await cube3x3x3.kpuzzle());
  const renderedPattern = () =>
    page
      .locator("twisty-player")
      .evaluate(
        async (element) =>
          (await (element as TwistyPlayer).experimentalModel.currentPattern.get()).patternData,
      );
  await expect.poll(renderedPattern).toEqual(base.applyAlg("R U' R' R").patternData);
  await page.getByRole("button", { name: "Final state", exact: true }).click();
  await expect(page.getByTestId("cube-caption")).toContainText("4 / 4 pairs solved");
  await expect.poll(renderedPattern).toEqual(base.patternData);
  // Switch modes; both use the same prepared catalog.
  for (const advanced of [false, true]) {
    await page.getByLabel("Include advanced wrong-slot cases").setChecked(advanced);
    await page.getByRole("button", { name: "Calculate best path" }).click();
    await expect(page.getByTestId("path-cost")).toHaveText("3 ETM");
    await expect(page.getByText(/1 case applications · 0 U turns/)).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("invalid presets surface worker exceptions and allow generating a new scramble", async ({
  page,
}) => {
  await page.goto("/?scramble=R");
  await expect(page.locator(".scramble-panel").getByRole("status")).toHaveText(
    "This scramble does not leave the white cross solved",
  );
  await page.getByRole("button", { name: "New scramble" }).click();
  await expect(page.getByRole("button", { name: "Calculate best path" })).toBeEnabled();
  await expect(page.getByTestId("cube-caption")).toContainText("White cross solved");
  await expect(page.locator(".scramble-panel").getByRole("status")).toBeEmpty();
});

test("a worker startup failure clears busy state and can be retried", async ({ page }) => {
  await page.route("**/assets/cube.worker-*.js", (route) => route.abort());
  await page.goto("/?scramble=");
  await expect(page.locator(".scramble-panel").getByRole("status")).toHaveText(
    "The cube worker could not start",
  );
  await expect(page.getByRole("button", { name: "New scramble" })).toBeEnabled();
  await page.unroute("**/assets/cube.worker-*.js");
  await page.getByRole("button", { name: "New scramble" }).click();
  await expect(page.getByRole("button", { name: "Calculate best path" })).toBeEnabled();
  await expect(page.getByTestId("cube-caption")).toContainText("White cross solved");
});

test("calculating a path needs no worker once the scramble is loaded", async ({ page }) => {
  await page.goto(`/?scramble=${encodeURIComponent("R U' R'")}`);
  await expect(page.getByTestId("scramble")).toHaveText("R U' R'");
  await page.evaluate(() => {
    Worker.prototype.postMessage = () => {
      throw new Error("Unexpected worker request while calculating a path");
    };
  });
  await page.getByRole("button", { name: "Calculate best path" }).click();
  await expect(page.getByTestId("path-cost")).toHaveText("3 ETM");
});

test("an already-solved cube reports zero action counts", async ({ page }) => {
  await page.goto("/?scramble=");
  await page.getByRole("button", { name: "Calculate best path" }).click();
  await expect(page.getByTestId("path-cost")).toHaveText("0 ETM");
  await expect(page.getByText(/0 case applications · 0 U turns/)).toBeVisible();
  await expect(page.getByText("The first two layers are already solved.")).toBeVisible();
});

test("generates a real random cross-solved scramble and fits a narrow viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Calculate best path" })).toBeEnabled();
  await expect(page.getByTestId("scramble")).not.toHaveText(/Generating/);
  await expect(page.getByTestId("cube-caption")).toContainText("White cross solved");
  await expect(page.locator("html")).toHaveJSProperty("scrollWidth", 390);
  await page.getByLabel("Include advanced wrong-slot cases").uncheck();
  await expect(page.getByText(/41 cases · top Pro algorithm/)).toBeVisible();
});
