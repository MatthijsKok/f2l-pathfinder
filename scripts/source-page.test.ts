import assert from "node:assert/strict";
import { test } from "node:test";
import { readPageData } from "./source-page.ts";
import { executionTurns, mirrorAlg } from "../src/core/notation.ts";

test("ETM preserves written moves and counts rotations and half turns once", () => {
  assert.equal(executionTurns("R' U2 R R U R'"), 6);
  assert.equal(executionTurns("y' r U2 M'"), 4);
  assert.equal(mirrorAlg("R U2 R' y'", "LR"), "L' U2 L y");
});

test("source parsing fails closed rather than accepting an error page", () => {
  assert.throws(() => readPageData("<html>Temporarily unavailable</html>"), /data stream/);
});
