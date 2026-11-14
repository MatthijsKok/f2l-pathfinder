import type { PlaybackGroup } from "./playback.ts";

interface SolutionPathProps {
  result: { cost: number; expanded: number } | null;
  groups: readonly PlaybackGroup[];
  position: number;
  onSelect: (position: number) => void;
}

export function SolutionPath({ result, groups, position, onSelect }: SolutionPathProps) {
  const groupsByKind = Object.groupBy(groups, (group) => group.action.kind);
  return (
    <section className="panel path-panel">
      <div className="section-heading">
        <h2>Lowest-cost path</h2>
        {result && (
          <span className="cost-badge" data-testid="path-cost">
            {result.cost} ETM
          </span>
        )}
      </div>
      {!result ? (
        <div className="empty-path">
          <span aria-hidden="true">↳</span>
          <p>
            Start with a scramble.
            <br />
            Then let the search find the route.
          </p>
          <p className="help">
            The case for every remaining pair is matched again after each U turn and algorithm.
          </p>
        </div>
      ) : (
        <>
          <p className="help">
            {[
              `${groupsByKind.case?.length ?? 0} case applications`,
              `${groupsByKind.u?.length ?? 0} U turns`,
              `${result.expanded.toLocaleString()} states expanded`,
            ].join(" · ")}
          </p>
          {groups.length === 0 && <p>The first two layers are already solved.</p>}
          <ol className="path-list" role="list">
            {groups.map(({ action, moves, start, end }, index) => (
              <li
                key={index}
                className={position > start && position <= end ? "current-group" : ""}
              >
                <div className="step-heading">
                  <h3>
                    <span className="step-number">{index + 1}</span>
                    {action.kind === "case" ? `${action.code} · ${action.slot}` : "U alignment"}
                    {action.kind === "case" && action.advanced && (
                      <span className="small-badge">advanced</span>
                    )}
                  </h3>
                  <span className="step-cost">{action.cost} ETM</span>
                </div>
                <div className="move-list">
                  {moves.map((move, moveIndex) => (
                    <button
                      type="button"
                      key={moveIndex}
                      className="move-button"
                      aria-label={`Move ${start + moveIndex + 1}: ${move}`}
                      aria-pressed={position === start + moveIndex + 1}
                      onClick={() => onSelect(start + moveIndex + 1)}
                    >
                      {move}
                    </button>
                  ))}
                </div>
                {action.kind === "case" && (
                  <a
                    className="source-link"
                    href={action.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {action.code} {action.slot} on SpeedCube Quest ↗
                  </a>
                )}
              </li>
            ))}
          </ol>
          <p className="help">
            Optimal for the selected algorithm set and these costs, not necessarily the fastest
            human execution. A top algorithm may disturb another pair, so the search can re-solve
            it.
          </p>
        </>
      )}
    </section>
  );
}
