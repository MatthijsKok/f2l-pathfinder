import { expect, test, vi } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import { inspectCube } from "./cube-inspection.ts";

const kpuzzle = await cube3x3x3.kpuzzle();

test("inspects the initial state and a completed insertion", () => {
  expect(inspectCube(kpuzzle, "", "")).toEqual({ status: "ready", pairCount: 4, cross: true });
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

test("cross disturbance is distinct from an orientation change", () => {
  const inspection = inspectCube(kpuzzle, "R U' R'", "R");
  expect(inspection.status).toBe("ready");
  if (inspection.status === "ready") expect(inspection.cross).toBe(false);
});

test("yaw rotations remain inspectable", () => {
  for (const yaw of ["y", "y2", "y'"]) {
    expect(inspectCube(kpuzzle, "", yaw)).toEqual({
      status: "ready",
      pairCount: 4,
      cross: true,
    });
  }
});

test("intermediate rotations and slices explicitly report an orientation change", () => {
  for (const prefix of ["x", "z", "M"]) {
    expect(inspectCube(kpuzzle, "", prefix)).toEqual({ status: "orientation-change" });
  }
  expect(inspectCube(kpuzzle, "", "x x'")).toEqual({
    status: "ready",
    pairCount: 4,
    cross: true,
  });
});

test("invalid notation is not disguised as an orientation change", () => {
  expect(() => inspectCube(kpuzzle, "R(", "")).toThrow();
  expect(() => inspectCube(kpuzzle, "", "R(")).toThrow();
});

test("unexpected model errors propagate unchanged", () => {
  const failure = new Error("Unexpected puzzle failure");
  const mock = vi.spyOn(kpuzzle, "defaultPattern").mockImplementationOnce(() => {
    throw failure;
  });
  try {
    expect(() => inspectCube(kpuzzle, "", "")).toThrow(failure);
  } finally {
    mock.mockRestore();
  }
});
