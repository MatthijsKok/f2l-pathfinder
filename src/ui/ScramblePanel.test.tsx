import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { F2LCase, PreferredAlgorithm } from "../core/catalog.ts";
import { ScramblePanel } from "./ScramblePanel.tsx";

const preferred: PreferredAlgorithm = {
  alg: "R U R'",
  auf: "",
  etm: 3,
  proUses: 1,
  sourceUrl: "https://speedcube.quest/algorithms/3x3/f2l/aa",
};
const basic: F2LCase = {
  code: "Aa",
  name: "Basic case",
  basic: true,
  setup: "R U' R'",
  algDataDate: "2026-11-14",
  slots: { FR: preferred, FL: null, BR: preferred, BL: null },
};
const advanced: F2LCase = {
  ...basic,
  code: "Ba",
  basic: false,
  slots: { FR: null, FL: null, BR: null, BL: null },
};
const props: ComponentProps<typeof ScramblePanel> = {
  scramble: "R U' R'",
  busy: null,
  expanded: 0,
  error: null,
  result: null,
  cases: [basic, advanced],
  advanced: true,
  onCalculate: () => undefined,
  onGenerate: () => undefined,
  onCancel: () => undefined,
  onAdvancedChange: () => undefined,
};

test("availability counts belong to the selected algorithm set", () => {
  const all = renderToStaticMarkup(<ScramblePanel {...props} />);
  expect(all).toContain("2 cases · top Pro algorithm per slot");
  expect(all).toContain("6 of 8 slot algorithms are unavailable");
  const restricted = renderToStaticMarkup(<ScramblePanel {...props} advanced={false} />);
  expect(restricted).toContain("1 cases · top Pro algorithm per slot");
  expect(restricted).toContain("2 of 4 slot algorithms are unavailable");
});

test("repeated panels have distinct, correctly associated labels and hints", () => {
  const html = renderToStaticMarkup(
    <>
      <ScramblePanel {...props} />
      <ScramblePanel {...props} />
    </>,
  );
  const controls = [...html.matchAll(/<input id="([^"]+)" aria-describedby="([^"]+)"/g)];
  expect(controls).toHaveLength(2);
  expect(new Set(controls.flatMap((match) => [match[1], match[2]])).size).toBe(4);
  for (const [, inputId, rulesId] of controls) {
    expect(html).toContain(`for="${inputId}"`);
    expect(html).toContain(`<p class="help" id="${rulesId}">`);
  }
});

test("busy searches disable configuration and expose indeterminate progress and cancellation", () => {
  const html = renderToStaticMarkup(<ScramblePanel {...props} busy="solve" expanded={2048} />);
  expect(html).toContain('class="primary" disabled=""');
  expect(html).toContain('<button type="button" disabled="">New scramble</button>');
  expect(html).toContain('type="checkbox" disabled=""');
  expect(html).toContain('<progress aria-label="Searching for the lowest-cost path">');
  expect(html).toContain("Cancel search");
});

test("errors are visible in the status region", () => {
  const html = renderToStaticMarkup(<ScramblePanel {...props} error="Worker failed" />);
  expect(html).toContain('<p class="status warning" role="status">Worker failed</p>');
});
