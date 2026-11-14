import type { PlaybackGroup } from "./playback.ts";
import { SolutionStep } from "./SolutionStep.tsx";

interface SolutionPathProps {
  result: { cost: number; expanded: number } | null;
  groups: readonly PlaybackGroup[];
  position: number;
  onPositionChange: (position: number) => void;
}

export function SolutionPath({ result, groups, position, onPositionChange }: SolutionPathProps) {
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
            {groups.map((group, index) => (
              <SolutionStep
                key={index}
                group={group}
                stepNumber={index + 1}
                position={position}
                onPositionChange={onPositionChange}
              />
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
