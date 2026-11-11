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
  expect(errors).toEqual([]);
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
