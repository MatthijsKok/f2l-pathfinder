import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { CubeState, F2LAction } from "../core/cube.ts";
import { crossSolvedScramble } from "../core/scramble.ts";
import type { SearchResult } from "../core/search.ts";
import { solveBestPath } from "../engine/solve.ts";

type Operation = "scramble" | "solve";

export function useEngine() {
  const activeTask = useRef<object | null>(null);
  const [scramble, setScramble] = useState<string | null>(null);
  const [busy, setBusy] = useState<Operation | null>("scramble");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResult<CubeState, F2LAction> | null>(null);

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
      if (isCurrent()) setError(error instanceof Error ? error.message : String(error));
    }
    if (isCurrent()) {
      activeTask.current = null;
      setBusy(null);
    }
  }

  function generate() {
    return run("scramble", crossSolvedScramble, setScramble);
  }

  function solve(advanced: boolean) {
    if (scramble === null) return;
    return run("solve", () => solveBestPath(scramble, advanced), setResult);
  }

  const generateInitialScramble = useEffectEvent(generate);
  useEffect(() => {
    // Skip generating a scramble for the discarded Strict Mode mount.
    let mounted = true;
    queueMicrotask(() => {
      if (mounted) void generateInitialScramble();
    });
    return () => {
      mounted = false;
      activeTask.current = null;
    };
  }, []);

  return { scramble, busy, error, result, generate, solve, clearResult };
}
