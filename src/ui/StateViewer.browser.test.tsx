import type { TwistyPlayer } from "cubing/twisty";
import { useState } from "react";
import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import type { PlaybackStep } from "./playback.ts";
import { StateViewer } from "./StateViewer.tsx";
import "../style.css";

function PlaybackViewer() {
  const [selection, setSelection] = useState({ position: 0, step: 0 as PlaybackStep });
  return (
    <StateViewer
      scramble=""
      moves={["x", "x'"]}
      {...selection}
      onPositionChange={(position, step = 0) => setSelection({ position, step })}
    />
  );
}

test("steps animate on the solution timeline and jumps seek directly", async () => {
  const screen = await render(<PlaybackViewer />);
  const caption = screen.getByTestId("cube-caption");
  const next = screen.getByRole("button", { name: "Next move", exact: true });

  const player = screen
    .getByTestId("cube-view")
    .element()
    .querySelector<TwistyPlayer>("twisty-player")!;
  player.tempoScale = 3;
  const model = player.experimentalModel;
  const moving = async () => (await model.currentMoveInfo.get()).currentMoves[0]?.move.toString();
  const timestamp = async () => (await model.detailedTimelineInfo.get()).timestamp;

  await expect.element(caption).toMatchTextContent("4 / 4 pairs solved · White cross solved");
  await expect.poll(async () => (await model.alg.get()).alg.toString()).toBe("x x'");
  const firstTurnEnd = (await model.timeRange.get()).end / 2;
  await next.click();
  await expect.poll(moving).toBe("x");
  await expect.poll(timestamp).toBe(firstTurnEnd);
  await expect.element(caption).toMatchTextContent("Orientation changes inside this algorithm");
  await next.click();
  await expect.element(caption).toMatchTextContent("4 / 4 pairs solved · White cross solved");
  await expect.element(next).toBeDisabled();
  await expect.poll(moving).toBe("x'");
  await screen.getByRole("button", { name: "Previous move", exact: true }).click();
  await expect.poll(async () => (await model.playingInfo.get()).direction).toBe(-1);
  await expect.poll(timestamp).toBe(firstTurnEnd);
  await screen.getByRole("button", { name: "Start", exact: true }).click();
  await expect.element(caption).toMatchTextContent("After the scramble");
  await expect.poll(timestamp).toBe(0);
  expect((await model.playingInfo.get()).playing).toBe(false);
});
