import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** Bind cubing.js's worker URL to an actual bundled worker, not the caller's bundle.
 * Its esbuild fallback exports import.meta.url; when inlined into our worker,
 * that can point back to our application's API instead of cubing.js's search API.
 */
export function cubingWorkerPlugin(): Plugin {
  const virtualId = "\0cubing-search-worker-url";
  const entry = fileURLToPath(
    new URL("../chunks/search-worker-entry.js", import.meta.resolve("cubing/search")),
  );
  return {
    name: "cubing-search-worker-url",
    enforce: "pre",
    resolveId(source, importer) {
      if (source === "./search-worker-entry.js" && importer?.includes("/cubing/")) return virtualId;
    },
    load(id) {
      if (id !== virtualId) return;
      return `import url from ${JSON.stringify(`${entry}?worker&url`)}; export const WORKER_ENTRY_FILE_URL = url;`;
    },
  };
}
