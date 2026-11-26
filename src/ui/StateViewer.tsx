import { inspectCube } from "./cube-inspection.ts";
import { CubeView } from "./CubeView.tsx";
import type { PlaybackStep } from "./playback.ts";

interface StateViewerProps {
  scramble: string | null;
  moves: readonly string[];
  position: number;
  step: PlaybackStep;
  onPositionChange: (position: number, step?: PlaybackStep) => void;
}

export function StateViewer({
  scramble,
  moves,
  position,
  step,
  onPositionChange,
}: StateViewerProps) {
  const inspection =
    scramble === null ? null : inspectCube(scramble, moves.slice(0, position).join(" "));
  const caption =
    scramble === null
      ? "Waiting for a scramble"
      : position === 0
        ? "After the scramble"
        : `After ${moves[position - 1]}`;
  return (
    <section className="panel viewer-panel">
      <div className="section-heading">
        <h2>Explore the state</h2>
        <span className="badge">
          {position === 0 ? "Initial state" : `Move ${position} / ${moves.length}`}
        </span>
      </div>
      <figure>
        {scramble !== null ? (
          <CubeView scramble={scramble} alg={moves.join(" ")} position={position} step={step} />
        ) : (
          <div className="cube-placeholder" />
        )}
        <figcaption data-testid="cube-caption">
          <strong>{caption}</strong>
          <span>
            {inspection
              ? `${inspection.pairCount} / 4 pairs solved · ${inspection.cross ? "White cross solved" : "Cross temporarily disturbed"}`
              : "White down · Green front"}
          </span>
        </figcaption>
      </figure>
      <div className="playback-controls">
        <button type="button" disabled={position === 0} onClick={() => onPositionChange(0)}>
          Start
        </button>
        <button
          type="button"
          disabled={position === 0}
          onClick={() => onPositionChange(position - 1, -1)}
        >
          Previous move
        </button>
        <button
          type="button"
          disabled={position >= moves.length}
          onClick={() => onPositionChange(position + 1, 1)}
        >
          Next move
        </button>
        <button
          type="button"
          disabled={!moves.length || position === moves.length}
          onClick={() => onPositionChange(moves.length)}
        >
          Final state
        </button>
      </div>
      <p className="help">
        Click any move in the path to see the state immediately after it. Rotations inside
        algorithms are shown as written.
      </p>
    </section>
  );
}
