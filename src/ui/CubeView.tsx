import { TwistyPlayer } from "cubing/twisty";
import type { ExperimentalLeafIndex } from "cubing/twisty";
import { useEffect, useRef, useState } from "react";
import type { PlaybackStep } from "./playback.ts";

interface CubeViewProps {
  scramble: string;
  alg: string;
  position: number;
  step: PlaybackStep;
}

export function CubeView({ scramble, alg, position, step }: CubeViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<TwistyPlayer | null>(null);
  const [view, setView] = useState<"3D" | "2D">("3D");

  useEffect(() => {
    const cube = new TwistyPlayer({
      puzzle: "3x3x3",
      background: "none",
      controlPanel: "none",
      hintFacelets: "floating",
      cameraLatitude: 25,
      cameraLongitude: 30,
    });
    // Keep one timeline boundary per move, even for turns on the same axis.
    cube.indexer = "tree";
    player.current = cube;
    host.current?.appendChild(cube);
    return () => {
      cube.remove();
      player.current = null;
    };
  }, []);

  useEffect(() => {
    player.current!.visualization = view;
  }, [view]);

  useEffect(() => {
    const cube = player.current!;
    cube.experimentalSetupAlg = `z2 ${scramble}`;
    cube.alg = alg;
  }, [scramble, alg]);

  useEffect(() => {
    const cube = player.current!;
    let cancelled = false;
    void cube.experimentalModel.indexer.get().then((indexer) => {
      if (cancelled) return;
      // A step starts at the boundary we just left, even if the last turn was interrupted.
      const start = (position - step) as ExperimentalLeafIndex;
      cube.timestamp = indexer.indexToMoveStartTimestamp(start);
      if (step !== 0) {
        cube.controller.animationController.play({ direction: step, untilBoundary: "move" });
      }
    });
    return () => {
      cancelled = true;
      cube.pause();
    };
  }, [scramble, alg, position, step]);

  return (
    <>
      <div className="cube-host" ref={host} data-testid="cube-view" />
      <div className="view-switch">
        <button
          type="button"
          className="quiet"
          onClick={() => setView(view === "3D" ? "2D" : "3D")}
        >
          {view === "3D" ? "Show 2D net" : "Show 3D cube"}
        </button>
        <span>{view === "3D" ? "Drag to orbit" : "All six faces"}</span>
      </div>
    </>
  );
}
