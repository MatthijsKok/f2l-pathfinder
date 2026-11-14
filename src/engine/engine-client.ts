import { proxy, releaseProxy, wrap } from "comlink";
import type { CubeEngine } from "./cube.worker.ts";

export function createEngineClient(
  worker = new Worker(new URL("./cube.worker.ts", import.meta.url), { type: "module" }),
) {
  const engine = wrap<CubeEngine>(worker);
  const lifetime = new AbortController();

  function dispose(reason: Error = new DOMException("Search cancelled.", "AbortError")) {
    if (lifetime.signal.aborted) return;
    lifetime.abort(reason);
    engine[releaseProxy]();
    worker.terminate();
  }

  worker.addEventListener("error", (event) => {
    dispose(new Error(event.message || "The cube worker could not start"));
  });
  worker.addEventListener("messageerror", () => {
    dispose(new Error("The cube worker returned an unreadable response"));
  });

  async function run<T>(task: () => T): Promise<Awaited<T>> {
    const { signal } = lifetime;
    signal.throwIfAborted();
    // Comlink does not reject pending calls when a worker is terminated.
    const interrupted = Promise.withResolvers<never>();
    const onAbort = () => interrupted.reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    try {
      return await Promise.race([task(), interrupted.promise]);
    } finally {
      signal.removeEventListener("abort", onAbort);
    }
  }

  return {
    generate: (preset?: string) => run(() => engine.generate(preset)),
    solve: (scramble: string, advanced: boolean, onProgress: (expanded: number) => void) =>
      run(() => engine.solve(scramble, advanced, proxy(onProgress))),
    dispose,
  };
}

export type EngineClient = ReturnType<typeof createEngineClient>;
