import { expect, test } from "@playwright/test";

test("a worker startup failure clears busy state and can be retried", async ({ page }) => {
  await page.route("**/assets/cube.worker-*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator(".scramble-panel").getByRole("status")).toHaveText(
    "The cube worker could not start",
  );
  await expect(page.getByRole("button", { name: "New scramble" })).toBeEnabled();
  await page.unroute("**/assets/cube.worker-*.js");
  await page.getByRole("button", { name: "New scramble" }).click();
  await expect(page.getByRole("button", { name: "Calculate best path" })).toBeEnabled();
  await expect(page.getByTestId("cube-caption")).toContainText("White cross solved");
});

test("generates a real random cross-solved scramble and fits a narrow viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://speedcube.quest/**", (route) => route.abort());
  // Old scramble links should behave like any other visit, even with an invalid cross.
  await page.goto("/?scramble=R");
  await expect(page.getByRole("button", { name: "Calculate best path" })).toBeEnabled();
  await expect(page.getByTestId("scramble")).not.toHaveText(/Generating/);
  await expect(page.getByTestId("cube-caption")).toContainText("White cross solved");
  await expect(page.locator("html")).toHaveJSProperty("scrollWidth", 390);
  await page.getByLabel("Include advanced wrong-slot cases").uncheck();
  await expect(page.getByText(/41 cases · top Pro algorithm/)).toBeVisible();
});
