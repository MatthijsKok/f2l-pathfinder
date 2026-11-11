import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // cubing.js resolves its own worker entry relative to its ESM modules.
  optimizeDeps: { exclude: ["cubing"] },
  build: { target: "es2022" },
  worker: { format: "es" },
});
