import { cube3x3x3 } from "cubing/puzzles";
import type { TwistyPlayer } from "cubing/twisty";
import { afterEach, expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { whiteDownSolved } from "../core/cube.ts";
import { createEngineClient } from "../engine/engine-client.ts";
import { App } from "./App.tsx";
import "../style.css";

vi.mock(import("../engine/engine-client.ts"), () => ({ createEngineClient: vi.fn() }));

afterEach(() => vi.restoreAllMocks());

test("calculates locally in both modes and displays the selected cube state", async () => {
  const scramble = "R U' R'";
  vi.mocked(createEngineClient).mockReturnValue({
    generate: async () => scramble,
    dispose: vi.fn(),
  });
  const screen = await render(<App />);
  await expect.element(screen.getByTestId("scramble")).toHaveTextContent(scramble);
  const calculate = screen.getByRole("button", { name: "Calculate best path" });
  const workerRequest = vi.spyOn(Worker.prototype, "postMessage");
  for (const advanced of [true, false]) {
    if (!advanced) await screen.getByLabelText("Include advanced wrong-slot cases").click();
    await calculate.click();
    await expect.element(screen.getByTestId("path-cost")).toHaveTextContent("3 ETM");
    await expect.element(screen.getByText(/1 case applications · 0 U turns/)).toBeVisible();
  }
  expect(workerRequest).not.toHaveBeenCalled();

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
  await expect
    .poll(async () =>
      [...(await player.experimentalCurrentCanvases())].some((canvas) => canvas.height > 100),
    )
    .toBe(true);
  await expect.poll(renderedPattern).toEqual(base.applyAlg(`${scramble} R`).patternData);
  await screen.getByRole("button", { name: "Final state", exact: true }).click();
  await expect.element(caption).toMatchTextContent("4 / 4 pairs solved");
  await expect.poll(renderedPattern).toEqual(base.patternData);
});

test("New scramble clears the old solution and an already-solved cube needs no moves", async () => {
  const generate = vi.fn(async () => "").mockResolvedValueOnce("R U' R'");
  vi.mocked(createEngineClient).mockReturnValue({ generate, dispose: vi.fn() });
  const screen = await render(<App />);
  const calculate = screen.getByRole("button", { name: "Calculate best path" });
  await calculate.click();
  await expect.element(screen.getByTestId("path-cost")).toHaveTextContent("3 ETM");
  await screen.getByRole("button", { name: "New scramble" }).click();
  await expect.element(screen.getByTestId("path-cost")).not.toBeInTheDocument();
  await calculate.click();
  await expect.element(screen.getByTestId("path-cost")).toHaveTextContent("0 ETM");
  await expect.element(screen.getByText(/0 case applications · 0 U turns/)).toBeVisible();
  await expect.element(screen.getByText("The first two layers are already solved.")).toBeVisible();
  expect(generate).toHaveBeenCalledTimes(2);
});
