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
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  await expect(page.getByTestId("cube-caption")).toContainText("After U");
  await page.getByRole("button", { name: "Previous move", exact: true }).click();
  await expect(move).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByTestId("cube-caption")).toContainText("After the scramble");
  await expect(page.getByRole("button", { name: "Previous move", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Final state", exact: true }).click();
  await expect(page.getByTestId("cube-caption")).toContainText("4 / 4 pairs solved");
  await expect.poll(renderedPattern).toEqual(base.patternData);
  await expect(page.getByRole("button", { name: "Next move", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Show 2D net", exact: true }).click();
  await expect(page.locator("twisty-player")).toHaveCount(1);
  await expect.poll(renderedPattern).toEqual(base.patternData);
  // Compile the restricted model, then reuse the cached advanced model.
  for (const advanced of [false, true]) {
    await page.getByLabel("Include advanced wrong-slot cases").setChecked(advanced);
    await expect(page.getByTestId("path-cost")).toHaveCount(0);
    await expect(page.getByTestId("cube-caption")).toContainText("After the scramble");
    await page.getByRole("button", { name: "Calculate best path" }).click();
    await expect(page.getByTestId("path-cost")).toHaveText("3 ETM");
    await expect(page.getByText(/1 case applications · 0 U turns/)).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("an already-solved cube reports zero action counts", async ({ page }) => {
  await page.goto("/?scramble=");
  await page.getByRole("button", { name: "Calculate best path" }).click();
  await expect(page.getByTestId("path-cost")).toHaveText("0 ETM");
  await expect(page.getByText(/0 case applications · 0 U turns/)).toBeVisible();
  await expect(page.getByText("The first two layers are already solved.")).toBeVisible();
});

test("playback selection crosses U-alignment and case-group boundaries", async ({ page }) => {
  await page.goto(`/?scramble=${encodeURIComponent("R U' R' U2")}`);
  await page.getByRole("button", { name: "Calculate best path" }).click();
  await expect(page.getByText(/1 case applications · 1 U turns/)).toBeVisible();
  const groups = page.locator(".path-list > li");
  await expect(groups).toHaveCount(2);
  await page.getByRole("button", { name: "Move 1: U2", exact: true }).click();
  await expect(groups.nth(0)).toHaveClass("current-group");
  await page.getByRole("button", { name: "Next move", exact: true }).click();
  await expect(groups.nth(1)).toHaveClass("current-group");
  await expect(groups.nth(0)).not.toHaveClass("current-group");
  await expect(page.getByRole("button", { name: "Move 2: R", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Final state", exact: true }).click();
  await expect(page.getByTestId("cube-caption")).toContainText("4 / 4 pairs solved");
});

test("invalid presets show an explicit error and allow recovery", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?scramble=R");
  await expect(page.locator(".scramble-panel").getByRole("status")).toHaveText(
    "This scramble does not leave the white cross solved",
  );
  await expect(page.getByRole("button", { name: "Calculate best path" })).toBeDisabled();
  await expect(page.getByTestId("cube-caption")).toContainText("Waiting for a scramble");
  await page.getByRole("button", { name: "New scramble", exact: true }).click();
  await expect(page.getByRole("button", { name: "Calculate best path" })).toBeEnabled();
  await expect(page.getByTestId("cube-caption")).toContainText("White cross solved");
  await expect(page.locator(".scramble-panel").getByRole("status")).toBeEmpty();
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
