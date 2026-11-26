import { CubeView } from "./CubeView.tsx";
import type { PlaybackStep } from "./playback.ts";
import { useCubeInspection } from "./use-cube-inspection.ts";
import type { CubeInspectionState } from "./use-cube-inspection.ts";

interface StateViewerProps {
  scramble: string | null;
  moves: readonly string[];
  position: number;
  step: PlaybackStep;
  onPositionChange: (position: number, step?: PlaybackStep) => void;
}

function describeInspection(inspection: CubeInspectionState): string {
  switch (inspection.status) {
    case "ready":
      return `${inspection.pairCount} / 4 pairs solved · ${inspection.cross ? "White cross solved" : "Cross temporarily disturbed"}`;
    case "orientation-change":
      return "Orientation changes inside this algorithm";
    case "loading":
      return "Preparing cube state…";
    case "error":
      return "Cube state unavailable";
    case "waiting":
      return "White down · Green front";
  }
}

export function StateViewer({
  scramble,
  moves,
  position,
  step,
  onPositionChange,
}: StateViewerProps) {
  const prefix = moves.slice(0, position).join(" ");
  const inspection = useCubeInspection(scramble, prefix);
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
          <span>{describeInspection(inspection)}</span>
        </figcaption>
      </figure>
      <p className="status warning" role="status">
        {inspection.status === "error" ? inspection.message : ""}
      </p>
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
