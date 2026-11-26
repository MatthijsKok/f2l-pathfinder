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
      scramble="R U' R'"
      moves={["R", "U", "R'"]}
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

  await expect.element(caption).toMatchTextContent("3 / 4 pairs solved · White cross solved");
  await expect.poll(async () => (await model.alg.get()).alg.toString()).toBe("R U R'");
  const end = (await model.timeRange.get()).end;
  await next.click();
  await expect.poll(moving).toBe("R");
  await expect.poll(timestamp).toBe(end / 3);
  await expect
    .element(caption)
    .toMatchTextContent("2 / 4 pairs solved · Cross temporarily disturbed");
  await screen.getByRole("button", { name: "Final state", exact: true }).click();
  await expect.poll(timestamp).toBe(end);
  await expect.element(caption).toMatchTextContent("4 / 4 pairs solved · White cross solved");
  await expect.element(next).toBeDisabled();
  await screen.getByRole("button", { name: "Previous move", exact: true }).click();
  await expect.poll(async () => (await model.playingInfo.get()).direction).toBe(-1);
  await expect.poll(timestamp).toBe((end * 2) / 3);
  await screen.getByRole("button", { name: "Start", exact: true }).click();
  await expect.element(caption).toMatchTextContent("After the scramble");
  await expect.poll(timestamp).toBe(0);
  expect((await model.playingInfo.get()).playing).toBe(false);
});
