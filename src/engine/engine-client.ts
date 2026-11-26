import { releaseProxy, wrap } from "comlink";
import type { CubeEngine } from "./cube.worker.ts";

export function createEngineClient(
  worker = new Worker(new URL("./cube.worker.ts", import.meta.url), { type: "module" }),
) {
  const engine = wrap<CubeEngine>(worker);
  const lifetime = new AbortController();

  function dispose(
    reason: Error = new DOMException("Scramble generation cancelled.", "AbortError"),
  ) {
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

  async function generate(preset?: string): Promise<string> {
    const { signal } = lifetime;
    signal.throwIfAborted();
    // Comlink does not reject pending calls when a worker is terminated.
    const interrupted = Promise.withResolvers<never>();
    const onAbort = () => interrupted.reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    try {
      return await Promise.race([engine.generate(preset), interrupted.promise]);
    } finally {
      signal.removeEventListener("abort", onAbort);
    }
  }

  return { generate, dispose };
}

export type EngineClient = ReturnType<typeof createEngineClient>;
