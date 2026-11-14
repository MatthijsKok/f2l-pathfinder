import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { buildPlayback } from "./playback.ts";
import { SolutionPath } from "./SolutionPath.tsx";

const playback = buildPlayback([
  { kind: "u", alg: "U2", cost: 1 },
  {
    kind: "case",
    alg: "R U R'",
    cost: 3,
    code: "Aa",
    slot: "FR",
    advanced: true,
    sourceUrl: "https://speedcube.quest/algorithms/3x3/f2l/aa",
  },
]);

const onSelect = () => undefined;

test("the empty path does not claim that F2L is solved", () => {
  const html = renderToStaticMarkup(
    <SolutionPath result={null} groups={[]} position={0} onSelect={onSelect} />,
  );
  expect(html).toContain("Then let the search find the route.");
  expect(html).not.toContain("path-cost");
  expect(html).not.toContain("already solved");
});

test("an already-solved result reports zero actions", () => {
  const html = renderToStaticMarkup(
    <SolutionPath result={{ cost: 0, expanded: 0 }} groups={[]} position={0} onSelect={onSelect} />,
  );
  expect(html).toContain("0 ETM");
  expect(html).toContain("0 case applications · 0 U turns · 0 states expanded");
  expect(html).toContain("The first two layers are already solved.");
});

test("path summaries, selected moves and source metadata are derived from playback groups", () => {
  const html = renderToStaticMarkup(
    <SolutionPath
      result={{ cost: 4, expanded: 42 }}
      groups={playback.groups}
      position={2}
      onSelect={onSelect}
    />,
  );
  expect(html).toContain("4 ETM");
  expect(html).toContain("1 case applications · 1 U turns · 42 states expanded");
  expect(html).toContain('aria-label="Move 2: R" aria-pressed="true"');
  expect(html).toContain('<li class="current-group">');
  expect(html).toContain('class="small-badge">advanced');
  expect(html).toContain('href="https://speedcube.quest/algorithms/3x3/f2l/aa"');
});
