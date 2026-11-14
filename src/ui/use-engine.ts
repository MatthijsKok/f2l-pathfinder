import { useCallback, useEffect, useRef, useState } from "react";
import { createEngineClient, type EngineClient } from "../engine/engine-client.ts";
import type { CubeState, F2LAction } from "../core/cube.ts";
import type { SearchResult } from "../core/search.ts";

type Operation = "scramble" | "solve";

export function useEngine() {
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
        const client = (clientRef.current ??= createEngineClient());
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
      } finally {
        if (isCurrent()) {
          activeTask.current = null;
          setBusy(null);
        }
      }
    },
    [stop],
  );

  const generate = useCallback(
    () => run("scramble", (client) => client.generate(), setScramble),
    [run],
  );
  const solve = useCallback(
    (scramble: string, advanced: boolean) =>
      run(
        "solve",
        (client, onProgress) => client.solve(scramble, advanced, onProgress),
        (result) => {
          setResult(result);
          setExpanded(result.expanded);
        },
      ),
    [run],
  );
  const clearResult = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);
  const cancel = useCallback(() => {
    stop();
    setBusy(null);
    setError("Search cancelled.");
  }, [stop]);

  useEffect(() => {
    const preset = new URLSearchParams(window.location.search).get("scramble") ?? undefined;
    void run("scramble", (client) => client.generate(preset), setScramble);
    return stop;
  }, [run, stop]);

  return { scramble, busy, error, expanded, result, generate, solve, cancel, clearResult };
}
