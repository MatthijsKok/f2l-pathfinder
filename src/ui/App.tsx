import { Alg, Move } from "cubing/alg";
import type { KPuzzle } from "cubing/kpuzzle";
import { cube3x3x3 } from "cubing/puzzles";
import { useEffect, useMemo, useState } from "react";
import catalogJson from "../data/f2l.json";
import type { F2LCatalog } from "../core/catalog.ts";
import { hasWhiteCross, solvedSlots, whiteDownSolved } from "../core/cube.ts";
import { CubeView } from "./CubeView.tsx";
import { useEngine } from "./use-engine.ts";

const catalog = catalogJson as F2LCatalog;

export function App() {
  const engine = useEngine();
  const [advanced, setAdvanced] = useState(true);
  const [selected, setSelected] = useState(0);
  const [kpuzzle, setKPuzzle] = useState<KPuzzle | null>(null);
  useEffect(() => {
    void cube3x3x3.kpuzzle().then(setKPuzzle);
  }, []);
  useEffect(() => {
    setSelected(0);
  }, [engine.result, engine.scramble]);
  const solved = engine.result?.status === "solved" ? engine.result : null;
  const groups = useMemo(() => {
    let offset = 0;
    return (solved?.actions ?? []).map((action) => {
      const moves = Iterator.from(new Alg(action.alg).experimentalExpand())
        .filter((node) => node instanceof Move)
        .map((move) => move.toString())
        .toArray();
      const start = offset;
      offset += moves.length;
      return { action, moves, start, end: offset };
    });
  }, [solved]);
  const moves = groups.flatMap((group) => group.moves);
  const position = Math.min(selected, moves.length);
  const prefix = moves.slice(0, position).join(" ");
  let pairCount = 0;
  let cross: boolean | null = null;
  if (kpuzzle && engine.scramble !== null) {
    const pattern = whiteDownSolved(kpuzzle).applyAlg(`${engine.scramble} ${prefix}`);
    try {
      pairCount = solvedSlots(pattern).length;
      cross = hasWhiteCross(pattern);
    } catch {
      /* Rotations/slices inside a macro can temporarily move white away from D. */
    }
  }
  const included = catalog.cases.filter((entry) => advanced || entry.basic);
  const caseCount = included.length;
  const unavailableCount = included
    .flatMap((entry) => Object.values(entry.slots))
    .filter((alg) => alg === null).length;
  const actionsByKind = Object.groupBy(solved?.actions ?? [], (action) => action.kind);
  const status =
    engine.error ??
    (engine.result?.status === "unreachable"
      ? `No path exists using this algorithm set. ${advanced ? "Generate another scramble; some source cases have no algorithms." : "Try enabling advanced wrong-slot cases or generate another scramble."}`
      : engine.result?.status === "limit"
        ? "Search limit reached; an optimal path has not been proven. Try another scramble or a different algorithm set."
        : solved
          ? `Lowest-cost path found: ${solved.cost} ETM.`
          : "");
  return (
    <>
      <header className="page-header">
        <div className="brand-mark" aria-hidden="true">
          F2L
        </div>
        <div>
          <p className="eyebrow">3 × 3 · CFOP</p>
          <h1>F2L pathfinder</h1>
        </div>
        <p className="header-note">
          One cross. Every pair order.
          <br />
          Find the lowest-cost route.
        </p>
      </header>
      <main>
        <section className="panel scramble-panel">
          <div className="section-heading">
            <h2>Cross-solved scramble</h2>
            <span className="badge">White down · Green front</span>
          </div>
          <p className="scramble" data-testid="scramble">
            {engine.scramble ??
              (engine.busy
                ? "Generating a legal random state…"
                : "No scramble loaded. Choose New scramble.")}
          </p>
          <div className="controls">
            <button
              type="button"
              className="primary"
              disabled={!!engine.busy || engine.scramble === null}
              onClick={() => engine.solve(engine.scramble!, advanced)}
            >
              Calculate best path
            </button>
            <button type="button" disabled={!!engine.busy} onClick={engine.generate}>
              New scramble
            </button>
            {engine.busy === "solve" && (
              <button type="button" className="quiet" onClick={engine.cancel}>
                Cancel search
              </button>
            )}
            <label className="checkbox-label" htmlFor="advanced-cases">
              <input
                id="advanced-cases"
                aria-describedby="algorithm-rules"
                type="checkbox"
                checked={advanced}
                disabled={!!engine.busy}
                onChange={(event) => {
                  setAdvanced(event.target.checked);
                  engine.clearResult();
                }}
              />
              Include advanced wrong-slot cases
            </label>
          </div>
          <p className="help" id="algorithm-rules">
            {caseCount} cases · top Pro algorithm per slot · U / U2 / U′ = 1 · algorithms =
            displayed ETM. The toggle changes the algorithm set, not the scramble.
          </p>
          {unavailableCount > 0 && (
            <p className="help">
              {unavailableCount} of {caseCount * 4} slot algorithms are unavailable on the source.
              No fallbacks are added.
            </p>
          )}
          {engine.busy && (
            <div className="progress-row">
              <progress
                aria-label={
                  engine.busy === "solve"
                    ? "Searching for the lowest-cost path"
                    : "Generating a scramble"
                }
              />
              <span>
                {engine.busy === "solve"
                  ? `Searching… ${engine.expanded.toLocaleString()} states expanded`
                  : "Preparing scramble…"}
              </span>
            </div>
          )}
          <p
            className={`status ${engine.error || engine.result?.status === "limit" || engine.result?.status === "unreachable" ? "warning" : ""}`}
            role="status"
          >
            {status}
          </p>
        </section>
        <div className="workspace">
          <section className="panel viewer-panel">
            <div className="section-heading">
              <h2>Explore the state</h2>
              <span className="badge">
                {position === 0 ? "Initial state" : `Move ${position} / ${moves.length}`}
              </span>
            </div>
            <figure>
              {engine.scramble !== null ? (
                <CubeView scramble={engine.scramble} prefix={prefix} />
              ) : (
                <div className="cube-placeholder" />
              )}
              <figcaption data-testid="cube-caption">
                <strong>
                  {engine.scramble === null
                    ? "Waiting for a scramble"
                    : position === 0
                      ? "After the scramble"
                      : `After ${moves[position - 1]}`}
                </strong>
                <span>
                  {cross === null
                    ? engine.scramble === null
                      ? "White down · Green front"
                      : "Orientation changes inside this algorithm"
                    : `${pairCount} / 4 pairs solved · ${cross ? "White cross solved" : "Cross temporarily disturbed"}`}
                </span>
              </figcaption>
            </figure>
            <div className="playback-controls">
              <button type="button" disabled={position === 0} onClick={() => setSelected(0)}>
                Start
              </button>
              <button
                type="button"
                disabled={position === 0}
                onClick={() => setSelected(position - 1)}
              >
                Previous move
              </button>
              <button
                type="button"
                disabled={position >= moves.length}
                onClick={() => setSelected(position + 1)}
              >
                Next move
              </button>
              <button
                type="button"
                disabled={!moves.length || position === moves.length}
                onClick={() => setSelected(moves.length)}
              >
                Final state
              </button>
            </div>
            <p className="help">
              Click any move in the path to see the state immediately after it. Rotations inside
              algorithms are shown as written.
            </p>
          </section>
          <section className="panel path-panel">
            <div className="section-heading">
              <h2>Lowest-cost path</h2>
              {solved && (
                <span className="cost-badge" data-testid="path-cost">
                  {solved.cost} ETM
                </span>
              )}
            </div>
            {!solved ? (
              <div className="empty-path">
                <span aria-hidden="true">↳</span>
                <p>
                  Start with a scramble.
                  <br />
                  Then let the search find the route.
                </p>
                <p className="help">
                  The case for every remaining pair is matched again after each U turn and
                  algorithm.
                </p>
              </div>
            ) : (
              <>
                <p className="help">
                  {[
                    `${actionsByKind.case?.length ?? 0} case applications`,
                    `${actionsByKind.u?.length ?? 0} U turns`,
                    `${solved.expanded.toLocaleString()} states expanded`,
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
                          {action.kind === "case"
                            ? `${action.code} · ${action.slot}`
                            : "U alignment"}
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
                            onClick={() => setSelected(start + moveIndex + 1)}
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
                  Optimal for the selected algorithm set and these costs, not necessarily the
                  fastest human execution. A top algorithm may disturb another pair, so the search
                  can re-solve it.
                </p>
              </>
            )}
          </section>
        </div>
      </main>
      <footer>
        <p>
          Algorithms:{" "}
          <a href={catalog.source} target="_blank" rel="noreferrer">
            SpeedCube Quest
          </a>{" "}
          · Cube model & viewer:{" "}
          <a href="https://github.com/cubing/cubing.js" target="_blank" rel="noreferrer">
            cubing.js
          </a>
        </p>
        <p>
          Local snapshot · source data {catalog.algDataDate} · refresh with{" "}
          <code>pnpm data:refresh</code>
        </p>
      </footer>
    </>
  );
}
