import { Alg, Move } from "cubing/alg";
import type { F2LAction } from "../core/cube.ts";

/** Direction of a single animated turn, or 0 for an immediate seek. */
export type PlaybackStep = -1 | 0 | 1;

export interface PlaybackGroup {
  action: F2LAction;
  moves: string[];
  /** Zero-based offsets into Playback.moves; end is exclusive. */
  start: number;
  end: number;
}

export interface Playback {
  groups: PlaybackGroup[];
  moves: string[];
}

/** Expand actions into move-level playback without simplifying their algorithms. */
export function buildPlayback(actions: readonly F2LAction[]): Playback {
  let offset = 0;
  const groups = actions.map((action) => {
    const moves = Iterator.from(new Alg(action.alg).experimentalExpand())
      .filter((node) => node instanceof Move)
      .map((move) => move.toString())
      .toArray();
    const start = offset;
    offset += moves.length;
    return { action, moves, start, end: offset };
  });
  return { groups, moves: groups.flatMap((group) => group.moves) };
}
