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

/** Prepared actions contain one space-separated token per move. */
export function buildPlayback(actions: readonly F2LAction[]): Playback {
  let offset = 0;
  const groups = actions.map((action) => {
    const moves = action.alg.split(" ");
    const start = offset;
    offset += moves.length;
    return { action, moves, start, end: offset };
  });
  return { groups, moves: groups.flatMap((group) => group.moves) };
}
