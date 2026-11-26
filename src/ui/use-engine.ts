import { useCallback, useEffect, useRef, useState } from "react";
import type { CubeState, F2LAction } from "../core/cube.ts";
import type { SearchResult } from "../core/search.ts";
import { createEngineClient, type EngineClient } from "../engine/engine-client.ts";
import { solveBestPath } from "../engine/solve.ts";

type Operation = "scramble" | "solve";

export function useEngine(initialScramble?: string) {
  const clientRef = useRef<EngineClient | null>(null);
  const activeTask = useRef<object | null>(null);
  const [scramble, setScramble] = useState<string | null>(null);
  const [busy, setBusy] = useState<Operation | null>("scramble");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResult<CubeState, F2LAction> | null>(null);

  const stop = useCallback(() => {
    activeTask.current = null;
    clientRef.current?.dispose();
    clientRef.current = null;
  }, []);

  const run = useCallback(
    async <T>(operation: Operation, task: () => Promise<T>, onSuccess: (value: T) => void) => {
      const current = {};
      activeTask.current = current;
      const isCurrent = () => activeTask.current === current;
      try {
        const value = await task();
        if (isCurrent()) onSuccess(value);
      } catch (error) {
        if (isCurrent()) {
          setError(error instanceof Error ? error.message : String(error));
          if (operation === "scramble") stop();
          setBusy(null);
        }
        return;
      }
      if (isCurrent()) {
        activeTask.current = null;
        setBusy(null);
      }
    },
    [stop],
  );

  const generate = useCallback(
    (preset?: string) =>
      run(
        "scramble",
        () => {
          if (clientRef.current === null) clientRef.current = createEngineClient();
          return clientRef.current.generate(preset);
        },
        setScramble,
      ),
    [run],
  );

  function clearResult() {
    setResult(null);
    setError(null);
  }

  function solve(advanced: boolean) {
    if (scramble === null) return;
    clearResult();
    setBusy("solve");
    return run("solve", () => solveBestPath(scramble, advanced), setResult);
  }

  useEffect(() => {
    void generate(initialScramble);
    return stop;
  }, [initialScramble, generate, stop]);

  function newScramble() {
    clearResult();
    setBusy("scramble");
    return generate();
  }

  return { scramble, busy, error, result, generate: newScramble, solve, clearResult };
}
