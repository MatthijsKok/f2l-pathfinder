import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { StateViewer } from "./StateViewer.tsx";

const onSelect = () => undefined;

test("an unloaded scramble shows a placeholder with disabled playback", () => {
  const html = renderToStaticMarkup(
    <StateViewer scramble={null} moves={[]} position={0} onSelect={onSelect} />,
  );
  expect(html).toContain('class="cube-placeholder"');
  expect(html).toContain("Waiting for a scramble");
  expect(html).toContain("White down · Green front");
  expect([...html.matchAll(/<button type="button" disabled="">/g)]).toHaveLength(4);
});

test("puzzle loading is not presented as an algorithm orientation change", () => {
  const html = renderToStaticMarkup(
    <StateViewer scramble="R U' R'" moves={[]} position={0} onSelect={onSelect} />,
  );
  expect(html).toContain("After the scramble");
  expect(html).toContain("Preparing cube state…");
  expect(html).not.toContain("Orientation changes");
  expect(html).toContain('<p class="status warning" role="status"></p>');
});
