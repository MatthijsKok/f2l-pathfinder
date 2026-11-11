import { useEffect, useRef, useState } from "react";
import type { TwistyPlayer } from "cubing/twisty";

export function CubeView({ scramble, prefix }: { scramble: string; prefix: string }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<TwistyPlayer | null>(null);
  const latest = useRef({ scramble, prefix });
  latest.current = { scramble, prefix };
  const [error, setError] = useState(false);
  const [view, setView] = useState<"3D" | "2D">("3D");
  useEffect(() => {
    let disposed = false;
    void import("cubing/twisty")
      .then(({ TwistyPlayer }) => {
        if (disposed) return;
        const props = latest.current;
        const cube = new TwistyPlayer({
          puzzle: "3x3x3",
          experimentalSetupAlg: `z2 ${props.scramble}`,
          alg: props.prefix,
          background: "none",
          controlPanel: "none",
          hintFacelets: "floating",
          visualization: view,
          cameraLatitude: 25,
          cameraLongitude: 30,
        });
        cube.timestamp = "end";
        player.current = cube;
        host.current?.appendChild(cube);
      })
      .catch(() => {
        if (!disposed) setError(true);
      });
    return () => {
      disposed = true;
      player.current?.remove();
      player.current = null;
    };
  }, [view]);
  useEffect(() => {
    if (!player.current) return;
    player.current.experimentalSetupAlg = `z2 ${scramble}`;
    player.current.alg = prefix;
    player.current.timestamp = "end";
  }, [scramble, prefix]);
  return (
    <>
      <div className="cube-host" ref={host} data-testid="cube-view" />
      {error && (
        <p role="status">
          The cube viewer could not load. The scramble and move sequence remain available.
        </p>
      )}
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
