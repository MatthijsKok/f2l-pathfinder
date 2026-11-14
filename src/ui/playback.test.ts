import { expect, test } from "vitest";
import type { F2LAction } from "../core/cube.ts";
import { buildPlayback } from "./playback.ts";

const insertion: F2LAction = {
  kind: "case",
  alg: "R U R'",
  cost: 3,
  code: "Aa",
  slot: "FR",
  advanced: false,
  sourceUrl: "https://speedcube.quest/algorithms/3x3/f2l/aa",
};

test("an empty action list produces empty playback", () => {
  expect(buildPlayback([])).toEqual({ groups: [], moves: [] });
});

test("groups retain actions and cumulative offsets into the flattened moves", () => {
  const actions: readonly F2LAction[] = [
    { kind: "u", alg: "U2", cost: 1 },
    insertion,
    { kind: "u", alg: "U'", cost: 1 },
  ];
  for (const action of actions) Object.freeze(action);
  Object.freeze(actions);

  const playback = buildPlayback(actions);
  expect(playback).toEqual({
    groups: [
      { action: actions[0], moves: ["U2"], start: 0, end: 1 },
      { action: insertion, moves: ["R", "U", "R'"], start: 1, end: 4 },
      { action: actions[2], moves: ["U'"], start: 4, end: 5 },
    ],
    moves: ["U2", "R", "U", "R'", "U'"],
  });
  for (const [index, group] of playback.groups.entries()) {
    expect(group.action).toBe(actions[index]);
    expect(playback.moves.slice(group.start, group.end)).toEqual(group.moves);
  }
  expect(buildPlayback(actions)).toEqual(playback);
});

test("literal moves, rotations, wide turns and slices are not simplified", () => {
  const action: F2LAction = { ...insertion, alg: "R' U2 R R U R' y' r M'", cost: 9 };
  const playback = buildPlayback([action]);
  expect(playback.moves).toEqual(["R'", "U2", "R", "R", "U", "R'", "y'", "r", "M'"]);
  expect(playback.groups[0]).toEqual({ action, moves: playback.moves, start: 0, end: 9 });
});

test("grouped notation is expanded in execution order", () => {
  const action: F2LAction = { ...insertion, alg: "(R U R')2 [R, U]", cost: 10 };
  expect(buildPlayback([action]).moves).toEqual([
    "R",
    "U",
    "R'",
    "R",
    "U",
    "R'",
    "R",
    "U",
    "R'",
    "U'",
  ]);
});

test("non-move notation is ignored without dropping empty action groups", () => {
  const empty: F2LAction = { ...insertion, alg: "" };
  const annotated: F2LAction = { ...insertion, alg: "R . // pause\nU" };
  expect(buildPlayback([empty, annotated])).toEqual({
    groups: [
      { action: empty, moves: [], start: 0, end: 0 },
      { action: annotated, moves: ["R", "U"], start: 0, end: 2 },
    ],
    moves: ["R", "U"],
  });
});
