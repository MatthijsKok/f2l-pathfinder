/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vite";
import { cubingWorkerPlugin } from "./scripts/cubing-worker-plugin.ts";

export default defineConfig({
  plugins: [react({ compiler: { logDiagnostics: true } }), cubingWorkerPlugin()],
  // cubing.js resolves its own worker entry relative to its ESM modules.
  optimizeDeps: {
    exclude: ["cubing"],
  },
  build: {
    target: "esnext",
  },
  worker: {
    format: "es",
    plugins: () => [cubingWorkerPlugin()],
  },
  test: {
    projects: [
      {
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
        },
      },
      {
        plugins: [react({ compiler: { logDiagnostics: true } })],
        optimizeDeps: { exclude: ["cubing"], include: ["comlink"] },
        test: {
          name: "browser",
          include: ["src/**/*.browser.test.tsx"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
