import { useEffect, useMemo, useState } from "react";
import catalogJson from "../data/f2l.json";
import type { F2LCatalog } from "../core/catalog.ts";
import { buildPlayback } from "./playback.ts";
import { ScramblePanel } from "./ScramblePanel.tsx";
import { SolutionPath } from "./SolutionPath.tsx";
import { StateViewer } from "./StateViewer.tsx";
import { useEngine } from "./use-engine.ts";

const catalog = catalogJson as F2LCatalog;

export function App() {
  const engine = useEngine();
  const [advanced, setAdvanced] = useState(true);
  const [selected, setSelected] = useState(0);
  useEffect(() => {
    setSelected(0);
  }, [engine.result, engine.scramble]);
  const solved = engine.result?.status === "solved" ? engine.result : null;
  const { groups, moves } = useMemo(() => buildPlayback(solved?.actions ?? []), [solved]);
  const position = Math.min(selected, moves.length);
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
        <ScramblePanel
          scramble={engine.scramble}
          busy={engine.busy}
          expanded={engine.expanded}
          error={engine.error}
          result={engine.result}
          cases={catalog.cases}
          advanced={advanced}
          onCalculate={() => {
            if (engine.scramble !== null) engine.solve(engine.scramble, advanced);
          }}
          onGenerate={engine.generate}
          onCancel={engine.cancel}
          onAdvancedChange={(value) => {
            setAdvanced(value);
            engine.clearResult();
          }}
        />
        <div className="workspace">
          <StateViewer
            scramble={engine.scramble}
            moves={moves}
            position={position}
            onSelect={setSelected}
          />
          <SolutionPath
            result={solved}
            groups={groups}
            position={position}
            onSelect={setSelected}
          />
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
