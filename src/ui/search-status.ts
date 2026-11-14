import type { SearchResult } from "../core/search.ts";

export interface SearchStatus {
  message: string;
  warning: boolean;
}

export function getSearchStatus(
  result: SearchResult<unknown, unknown> | null,
  error: string | null,
  advanced: boolean,
): SearchStatus {
  if (error !== null) return { message: error, warning: true };
  switch (result?.status) {
    case "solved":
      return { message: `Lowest-cost path found: ${result.cost} ETM.`, warning: false };
    case "unreachable":
      return {
        message: `No path exists using this algorithm set. ${advanced ? "Generate another scramble; some source cases have no algorithms." : "Try enabling advanced wrong-slot cases or generate another scramble."}`,
        warning: true,
      };
    case "limit":
      return {
        message:
          "Search limit reached; an optimal path has not been proven. Try another scramble or a different algorithm set.",
        warning: true,
      };
    default:
      return { message: "", warning: false };
  }
}
