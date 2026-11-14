import type { PlaybackGroup } from "./playback.ts";

interface SolutionStepProps {
  group: PlaybackGroup;
  stepNumber: number;
  position: number;
  onPositionChange: (position: number) => void;
}

export function SolutionStep({
  group: { action, moves, start, end },
  stepNumber,
  position,
  onPositionChange,
}: SolutionStepProps) {
  return (
    <li className={position > start && position <= end ? "current-group" : ""}>
      <div className="step-heading">
        <h3>
          <span className="step-number">{stepNumber}</span>
          {action.kind === "case" ? `${action.code} · ${action.slot}` : "U alignment"}
          {action.kind === "case" && action.advanced && (
            <span className="small-badge">advanced</span>
          )}
        </h3>
        <span className="step-cost">{action.cost} ETM</span>
      </div>
      <div className="move-list">
        {moves.map((move, moveIndex) => {
          const movePosition = start + moveIndex + 1;
          return (
            <button
              type="button"
              key={moveIndex}
              className="move-button"
              aria-label={`Move ${movePosition}: ${move}`}
              aria-pressed={position === movePosition}
              onClick={() => onPositionChange(movePosition)}
            >
              {move}
            </button>
          );
        })}
      </div>
      {action.kind === "case" && (
        <a className="source-link" href={action.sourceUrl} target="_blank" rel="noreferrer">
          {action.code} {action.slot} on SpeedCube Quest ↗
        </a>
      )}
    </li>
  );
}
