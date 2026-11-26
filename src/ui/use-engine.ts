import { useEffect, useRef, useState } from "react";
import type { CubeState, F2LAction } from "../core/cube.ts";
import type { SearchResult } from "../core/search.ts";
import { createEngineClient, type EngineClient } from "../engine/engine-client.ts";
import { solveBestPath } from "../engine/solve.ts";

type Operation = "scramble" | "solve";

export function useEngine() {
  const clientRef = useRef<EngineClient | null>(null);
  const activeTask = useRef<object | null>(null);
  const [scramble, setScramble] = useState<string | null>(null);
  const [busy, setBusy] = useState<Operation | null>("scramble");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResult<CubeState, F2LAction> | null>(null);

  function stop() {
    activeTask.current = null;
    clientRef.current?.dispose();
    clientRef.current = null;
  }

  function clearResult() {
    setResult(null);
    setError(null);
  }

  async function run<T>(
    operation: Operation,
    task: () => Promise<T>,
    onSuccess: (value: T) => void,
  ) {
    clearResult();
    setBusy(operation);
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
  }

  function generate() {
    return run(
      "scramble",
      () => {
        if (clientRef.current === null) clientRef.current = createEngineClient();
        return clientRef.current.generate();
      },
      setScramble,
    );
  }

  function solve(advanced: boolean) {
    if (scramble === null) return;
    return run("solve", () => solveBestPath(scramble, advanced), setResult);
  }

  useEffect(() => {
    // Skip starting a worker if this mount is immediately cleaned up (e.g. Strict Mode).
    let mounted = true;
    queueMicrotask(() => {
      if (mounted) void generate();
    });
    return () => {
      mounted = false;
      stop();
    };
  }, [generate, stop]);

  return { scramble, busy, error, result, generate, solve, clearResult };
}
