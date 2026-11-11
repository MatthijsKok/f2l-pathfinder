import { useCallback, useEffect, useRef, useState } from "react";
import type { EngineRequest, EngineResponse } from "../engine/messages.ts";
import type { CubeState, F2LAction } from "../core/cube.ts";
import type { SearchResult } from "../core/search.ts";

type Request =
  | { type: "scramble"; preset?: string }
  | { type: "solve"; scramble: string; advanced: boolean };

export function useEngine() {
  const workerRef = useRef<Worker | null>(null);
  const requestId = useRef(0);
  const [scramble, setScramble] = useState<string | null>(null);
  const [busy, setBusy] = useState<"scramble" | "solve" | null>("scramble");
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(0);
  const [result, setResult] = useState<SearchResult<CubeState, F2LAction> | null>(null);

  const send = useCallback((request: Request) => {
    if (!workerRef.current) {
      const worker = new Worker(new URL("../engine/cube.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }: MessageEvent<EngineResponse>) => {
        if (data.id !== requestId.current) return;
        if (data.type === "progress") {
          setExpanded(data.expanded);
          return;
        }
        setBusy(null);
        if (data.type === "error") setError(data.message);
        else if (data.type === "scramble") setScramble(data.scramble);
        else {
          setResult(data.result);
          setExpanded(data.result.expanded);
        }
      };
      worker.onerror = (event) => {
        if (workerRef.current !== worker) return;
        worker.terminate();
        workerRef.current = null;
        setBusy(null);
        setError(event.message || "The cube worker could not start");
      };
      workerRef.current = worker;
    }
    setError(null);
    setResult(null);
    setExpanded(0);
    setBusy(request.type);
    workerRef.current.postMessage({ ...request, id: ++requestId.current } satisfies EngineRequest);
  }, []);
  const generate = useCallback(() => send({ type: "scramble" }), [send]);
  const solve = useCallback(
    (scramble: string, advanced: boolean) => send({ type: "solve", scramble, advanced }),
    [send],
  );
  const clearResult = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);
  const cancel = useCallback(() => {
    requestId.current++;
    workerRef.current?.terminate();
    workerRef.current = null;
    setBusy(null);
    setError("Search cancelled.");
  }, []);
  useEffect(() => {
    const preset = new URLSearchParams(window.location.search).get("scramble") ?? undefined;
    send({ type: "scramble", preset });
    return () => {
      requestId.current++;
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [send]);
  return { scramble, busy, error, expanded, result, generate, solve, cancel, clearResult };
}
