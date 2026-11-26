import { cube3x3x3 } from "cubing/puzzles";
import type { TwistyPlayer } from "cubing/twisty";
import { expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { whiteDownSolved } from "../core/cube.ts";
import { crossSolvedScramble } from "../core/scramble.ts";
import { App } from "./App.tsx";
import "../style.css";

vi.mock(import("../core/scramble.ts"), () => ({ crossSolvedScramble: vi.fn() }));

test("calculates and plays a known path, then clears it for a new scramble", async () => {
  const scramble = "R U' R'";
  const nextScramble = "L' U L";
  vi.mocked(crossSolvedScramble).mockResolvedValueOnce(scramble).mockResolvedValue(nextScramble);
  const screen = await render(<App />);
  await expect.element(screen.getByTestId("scramble")).toHaveTextContent(scramble);
  await screen.getByRole("button", { name: "Calculate best path" }).click();
  await expect.element(screen.getByTestId("path-cost")).toHaveTextContent("3 ETM");

  const move = screen.getByRole("button", { name: "Move 1: R", exact: true });
  await move.click();
  await expect.element(move).toHaveAttribute("aria-pressed", "true");
  const caption = screen.getByTestId("cube-caption");
  await expect.element(caption).toMatchTextContent("After R");
  const player = screen
    .getByTestId("cube-view")
    .element()
    .querySelector<TwistyPlayer>("twisty-player")!;
  const base = whiteDownSolved(await cube3x3x3.kpuzzle());
  const renderedPattern = async () =>
    (await player.experimentalModel.currentPattern.get()).patternData;
  await expect.poll(renderedPattern).toEqual(base.applyAlg(`${scramble} R`).patternData);
  await screen.getByRole("button", { name: "Final state", exact: true }).click();
  await expect.element(caption).toMatchTextContent("4 / 4 pairs solved");
  await expect.poll(renderedPattern).toEqual(base.patternData);

  await screen.getByRole("button", { name: "New scramble" }).click();
  await expect.element(screen.getByTestId("scramble")).toHaveTextContent(nextScramble);
  await expect.element(screen.getByTestId("path-cost")).not.toBeInTheDocument();
});
