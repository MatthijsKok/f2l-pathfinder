import { useId } from "react";
import type { F2LCase } from "../core/catalog.ts";
import type { SearchResult } from "../core/search.ts";
import { getSearchStatus } from "./search-status.ts";

interface ScramblePanelProps {
  scramble: string | null;
  busy: "scramble" | "solve" | null;
  expanded: number;
  error: string | null;
  result: SearchResult<unknown, unknown> | null;
  cases: readonly F2LCase[];
  advanced: boolean;
  onCalculate: () => void;
  onGenerate: () => void;
  onCancel: () => void;
  onAdvancedChange: (advanced: boolean) => void;
}

export function ScramblePanel({
  scramble,
  busy,
  expanded,
  error,
  result,
  cases,
  advanced,
  onCalculate,
  onGenerate,
  onCancel,
  onAdvancedChange,
}: ScramblePanelProps) {
  const advancedId = useId();
  const rulesId = useId();
  const included = cases.filter((entry) => advanced || entry.basic);
  const caseCount = included.length;
  const unavailableCount = included
    .flatMap((entry) => Object.values(entry.slots))
    .filter((alg) => alg === null).length;
  const status = getSearchStatus(result, error, advanced);
  return (
    <section className="panel scramble-panel">
      <div className="section-heading">
        <h2>Cross-solved scramble</h2>
        <span className="badge">White down · Green front</span>
      </div>
      <p className="scramble" data-testid="scramble">
        {scramble ??
          (busy ? "Generating a legal random state…" : "No scramble loaded. Choose New scramble.")}
      </p>
      <div className="controls">
        <button
          type="button"
          className="primary"
          disabled={!!busy || scramble === null}
          onClick={onCalculate}
        >
          Calculate best path
        </button>
        <button type="button" disabled={!!busy} onClick={onGenerate}>
          New scramble
        </button>
        {busy === "solve" && (
          <button type="button" className="quiet" onClick={onCancel}>
            Cancel search
          </button>
        )}
        <label className="checkbox-label" htmlFor={advancedId}>
          <input
            id={advancedId}
            aria-describedby={rulesId}
            type="checkbox"
            checked={advanced}
            disabled={!!busy}
            onChange={(event) => onAdvancedChange(event.target.checked)}
          />
          Include advanced wrong-slot cases
        </label>
      </div>
      <p className="help" id={rulesId}>
        {caseCount} cases · top Pro algorithm per slot · U / U2 / U′ = 1 · algorithms = displayed
        ETM. The toggle changes the algorithm set, not the scramble.
      </p>
      {unavailableCount > 0 && (
        <p className="help">
          {unavailableCount} of {caseCount * 4} slot algorithms are unavailable on the source. No
          fallbacks are added.
        </p>
      )}
      {busy && (
        <div className="progress-row">
          <progress
            aria-label={
              busy === "solve" ? "Searching for the lowest-cost path" : "Generating a scramble"
            }
          />
          <span>
            {busy === "solve"
              ? `Searching… ${expanded.toLocaleString()} states expanded`
              : "Preparing scramble…"}
          </span>
        </div>
      )}
      <p className={`status ${status.warning ? "warning" : ""}`} role="status">
        {status.message}
      </p>
    </section>
  );
}
