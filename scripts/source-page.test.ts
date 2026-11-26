import { expect, test } from "vitest";
import { readPageData } from "./source-page.ts";

test("reads the case metadata without decoding unrelated route data", () => {
  const entries = [
    { _1: 2 },
    "loaderData",
    { _3: 4 },
    "routes/algorithms/f2lDb",
    { _5: 6, _13: 14, _15: 16, _17: 18 },
    "selected",
    { _7: 8, _9: 10, _11: 12 },
    "code",
    "Mc",
    "name",
    "Example",
    "basic",
    false,
    "selectedSetup",
    "R U R'",
    "algDataDate",
    "2026-08-16",
    "rows",
    { unrelated: "opaque" },
  ];
  const html = `<script>stream.enqueue(${JSON.stringify(JSON.stringify(entries))})</script>`;
  expect(readPageData(html)).toEqual({
    selected: { code: "Mc", name: "Example", basic: false },
    selectedSetup: "R U R'",
    algDataDate: "2026-08-16",
  });
});

test("source parsing fails closed rather than accepting an error page", () => {
  expect(() => readPageData("<html>Temporarily unavailable</html>")).toThrow(/data stream/);
});
