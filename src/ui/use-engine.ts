import { useEffect, useState } from "react";
import type { CubeState, F2LAction } from "../core/cube.ts";
import { crossSolvedScramble } from "../core/scramble.ts";
import type { SearchResult } from "../core/search.ts";
import { solveBestPath } from "../engine/solve.ts";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useEngine() {
  const [scramble, setScramble] = useState<string | null>(null);
  const [busy, setBusy] = useState<"scramble" | "solve" | null>("scramble");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResult<CubeState, F2LAction> | null>(null);

  function clearResult() {
    setResult(null);
    setError(null);
  }

  function generate() {
    clearResult();
    setBusy("scramble");
  }

  useEffect(() => {
    if (busy !== "scramble") return;
    let ignore = false;
    void crossSolvedScramble().then(
      (generated) => {
        if (ignore) return;
        setScramble(generated);
        setBusy(null);
      },
      (cause: unknown) => {
        if (ignore) return;
        setError(errorMessage(cause));
        setBusy(null);
      },
    );
    return () => {
      ignore = true;
    };
  }, [busy]);

  async function solve(advanced: boolean) {
    if (scramble === null) return;
    clearResult();
    setBusy("solve");
    try {
      setResult(await solveBestPath(scramble, advanced));
    } catch (cause) {
      setError(errorMessage(cause));
    }
    setBusy(null);
  }

  return { scramble, busy, error, result, generate, solve, clearResult };
}
