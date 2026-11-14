import { useState } from "react";
import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { StateViewer } from "./StateViewer.tsx";
import "../style.css";

function PlaybackViewer() {
  const [position, setPosition] = useState(0);
  return (
    <StateViewer
      scramble=""
      moves={["x", "x'"]}
      position={position}
      onPositionChange={setPosition}
    />
  );
}

test("playback reports intermediate orientation changes and returns to the inspectable state", async () => {
  const screen = await render(<PlaybackViewer />);
  const caption = screen.getByTestId("cube-caption");
  const next = screen.getByRole("button", { name: "Next move", exact: true });

  await expect.element(caption).toMatchTextContent("4 / 4 pairs solved · White cross solved");
  await next.click();
  await expect.element(caption).toMatchTextContent("Orientation changes inside this algorithm");
  await next.click();
  await expect.element(caption).toMatchTextContent("4 / 4 pairs solved · White cross solved");
  await expect.element(next).toBeDisabled();
  await screen.getByRole("button", { name: "Start", exact: true }).click();
  await expect.element(caption).toMatchTextContent("After the scramble");
});
