import { expect, test } from "vitest";
import { inspectCube } from "./cube-inspection.ts";

test("inspects the initial state and a completed insertion", () => {
  expect(inspectCube("R U' R'", "")).toEqual({
    pairCount: 3,
    cross: true,
  });
  expect(inspectCube("R U' R'", "R U R'")).toEqual({
    pairCount: 4,
    cross: true,
  });
});
