import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** Give cubing.js's esbuild fallback the URL of its bundled search worker. */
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
