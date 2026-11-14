import { expect, test } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import { inspectCube } from "./cube-inspection.ts";

const kpuzzle = await cube3x3x3.kpuzzle();

test("inspects the initial state and a completed insertion", () => {
  expect(inspectCube(kpuzzle, "R U' R'", "")).toEqual({
    status: "ready",
    pairCount: 3,
    cross: true,
  });
  expect(inspectCube(kpuzzle, "R U' R'", "R U R'")).toEqual({
    status: "ready",
    pairCount: 4,
    cross: true,
  });
});

test("invalid notation throws instead of being disguised as an orientation change", () => {
  expect(() => inspectCube(kpuzzle, "R(", "")).toThrow();
  expect(() => inspectCube(kpuzzle, "", "R(")).toThrow();
});
