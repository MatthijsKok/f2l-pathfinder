import { useCallback, useEffect, useRef, useState } from "react";
import type { CubeState, F2LAction } from "../core/cube.ts";
import type { SearchResult } from "../core/search.ts";
import { createEngineClient, type EngineClient } from "../engine/engine-client.ts";

type Operation = "scramble" | "solve";

export function useEngine(initialScramble?: string) {
  const clientRef = useRef<EngineClient | null>(null);
  const activeTask = useRef<object | null>(null);
  const [scramble, setScramble] = useState<string | null>(null);
  const [busy, setBusy] = useState<Operation | null>("scramble");
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(0);
  const [result, setResult] = useState<SearchResult<CubeState, F2LAction> | null>(null);

  const stop = useCallback(() => {
    activeTask.current = null;
    clientRef.current?.dispose();
    clientRef.current = null;
  }, []);

  const run = useCallback(
    async <T>(
      operation: Operation,
      task: (client: EngineClient, onProgress: (expanded: number) => void) => Promise<T>,
      onSuccess: (value: T) => void,
    ) => {
      const current = {};
      activeTask.current = current;
      const isCurrent = () => activeTask.current === current;
      setError(null);
      setResult(null);
      setExpanded(0);
      setBusy(operation);
      try {
        let client = clientRef.current;
        if (client === null) {
          client = createEngineClient();
          clientRef.current = client;
        }
        const value = await task(client, (expanded) => {
          if (isCurrent()) setExpanded(expanded);
        });
        if (isCurrent()) onSuccess(value);
      } catch (error) {
        if (isCurrent()) {
          setError(error instanceof Error ? error.message : String(error));
          stop();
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

  function generate() {
    return run("scramble", (client) => client.generate(), setScramble);
  }

  function solve(advanced: boolean) {
    if (scramble === null) return;
    return run(
      "solve",
      (client, onProgress) => client.solve(scramble, advanced, onProgress),
      (result) => {
        setResult(result);
        setExpanded(result.expanded);
      },
    );
  }

  function clearResult() {
    setResult(null);
    setError(null);
  }

  function cancel() {
    stop();
    setBusy(null);
    setError("Search cancelled.");
  }

  useEffect(() => {
    void run("scramble", (client) => client.generate(initialScramble), setScramble);
    return stop;
  }, [initialScramble, run, stop]);

  return { scramble, busy, error, expanded, result, generate, solve, cancel, clearResult };
}
