import { expect, test } from "vitest";
import { readPageData } from "./source-page.ts";

test("source parsing fails closed rather than accepting an error page", () => {
  expect(() => readPageData("<html>Temporarily unavailable</html>")).toThrow(/data stream/);
});
