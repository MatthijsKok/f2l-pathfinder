import type { CubeState, F2LAction } from "../core/cube.ts";
import type { SearchResult } from "../core/search.ts";

export type EngineRequest =
  | { id: number; type: "scramble"; preset?: string }
  | { id: number; type: "solve"; scramble: string; advanced: boolean };

export type EngineResponse =
  | { id: number; type: "scramble"; scramble: string }
  | { id: number; type: "result"; result: SearchResult<CubeState, F2LAction>; elapsedMs: number }
  | { id: number; type: "progress"; expanded: number }
  | { id: number; type: "error"; message: string };
