import { useState } from "react";
import type { F2LCatalog } from "../core/catalog.ts";
import catalogJson from "../data/f2l.json";
import { buildPlayback } from "./playback.ts";
import type { PlaybackStep } from "./playback.ts";
import { ScramblePanel } from "./ScramblePanel.tsx";
import { SolutionPath } from "./SolutionPath.tsx";
import { StateViewer } from "./StateViewer.tsx";
import { useEngine } from "./use-engine.ts";

const catalog = catalogJson as F2LCatalog;

export function App() {
  const [preset] = useState(
    () => new URLSearchParams(window.location.search).get("scramble") ?? undefined,
  );
  const engine = useEngine(preset);
  const [advanced, setAdvanced] = useState(true);
  const [selection, setSelection] = useState({
    scramble: engine.scramble,
    result: engine.result,
    position: 0,
    step: 0 as PlaybackStep,
  });
  const solved = engine.result?.status === "solved" ? engine.result : null;
  const { groups, moves } = buildPlayback(solved?.actions ?? []);
  const { position, step } =
    selection.scramble === engine.scramble && selection.result === engine.result
      ? selection
      : { position: 0, step: 0 as const };

  function handlePositionChange(position: number, step: PlaybackStep = 0) {
    setSelection({ scramble: engine.scramble, result: engine.result, position, step });
  }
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
          onCalculate={() => void engine.solve(advanced)}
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
            step={step}
            onPositionChange={handlePositionChange}
          />
          <SolutionPath
            result={solved}
            groups={groups}
            position={position}
            onPositionChange={handlePositionChange}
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
