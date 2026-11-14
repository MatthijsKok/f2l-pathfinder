import { expect, test } from "vitest";
import type { SearchResult } from "../core/search.ts";
import { getSearchStatus } from "./search-status.ts";

const solved: SearchResult<unknown, unknown> = {
  status: "solved",
  cost: 3,
  actions: [],
  states: [],
  expanded: 10,
  visited: 20,
};

test("idle and cancelled results do not claim a solution", () => {
  expect(getSearchStatus(null, null, true)).toEqual({ message: "", warning: false });
  expect(getSearchStatus({ status: "cancelled", expanded: 0, visited: 0 }, null, true)).toEqual({
    message: "",
    warning: false,
  });
});

test("a solved result reports its exact cost", () => {
  expect(getSearchStatus(solved, null, true)).toEqual({
    message: "Lowest-cost path found: 3 ETM.",
    warning: false,
  });
});

test("unreachable guidance reflects the selected algorithm set", () => {
  const result = { status: "unreachable", expanded: 10, visited: 20 } as const;
  expect(getSearchStatus(result, null, true)).toEqual({
    message:
      "No path exists using this algorithm set. Generate another scramble; some source cases have no algorithms.",
    warning: true,
  });
  expect(getSearchStatus(result, null, false)).toEqual({
    message:
      "No path exists using this algorithm set. Try enabling advanced wrong-slot cases or generate another scramble.",
    warning: true,
  });
});

test("budget exhaustion does not claim optimality", () => {
  expect(getSearchStatus({ status: "limit", expanded: 10, visited: 20 }, null, true)).toEqual({
    message:
      "Search limit reached; an optimal path has not been proven. Try another scramble or a different algorithm set.",
    warning: true,
  });
});

test("errors take precedence over results, including cancellation feedback", () => {
  expect(getSearchStatus(solved, "Worker failed", true)).toEqual({
    message: "Worker failed",
    warning: true,
  });
  expect(getSearchStatus(null, "Search cancelled.", true)).toEqual({
    message: "Search cancelled.",
    warning: true,
  });
});
