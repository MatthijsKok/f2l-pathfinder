import { setSearchDebug } from "cubing/search";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App.tsx";
import "./style.css";

setSearchDebug({
  logPerf: false,
  scramblePrefetchLevel: "none",
  // Use the search worker URL supplied by cubingWorkerPlugin.
  prioritizeEsbuildWorkaroundForWorkerInstantiation: true,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
