import { expect, test } from "@playwright/test";

test("opens with a real cross-solved scramble", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Calculate best path" })).toBeEnabled();
  await expect(page.getByTestId("scramble")).toHaveText(/\S/);
  await expect(page.getByTestId("cube-caption")).toContainText("White cross solved");
});
