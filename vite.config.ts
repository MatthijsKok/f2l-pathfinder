import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { cubingWorkerPlugin } from "./scripts/cubing-worker-plugin.ts";

export default defineConfig({
  plugins: [react({ compiler: { logDiagnostics: true } }), cubingWorkerPlugin()],
  // cubing.js resolves its own worker entry relative to its ESM modules.
  optimizeDeps: { exclude: ["cubing"] },
  build: { target: "esnext" },
  worker: { format: "es", plugins: () => [cubingWorkerPlugin()] },
});
