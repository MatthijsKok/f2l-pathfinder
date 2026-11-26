import { expose } from "comlink";
import { afterEach, expect, test, vi } from "vitest";
import type { CubeEngine } from "./cube.worker.ts";
import { createEngineClient } from "./engine-client.ts";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function setup(overrides: Partial<CubeEngine> = {}) {
  const channel = new MessageChannel();
  const terminate = vi.fn(() => channel.port1.close());
  // A real message channel exercises Comlink without loading the cube solver.
  const worker = Object.assign(channel.port1, { terminate }) as unknown as Worker;
  const implementation: CubeEngine = {
    generate: vi.fn(async (preset) => preset ?? "R U' R'"),
    ...overrides,
  };
  expose(implementation, channel.port2);
  const client = createEngineClient(worker);
  cleanups.push(() => {
    client.dispose();
    channel.port1.close();
    channel.port2.close();
  });
  return { client, implementation, worker, terminate };
}

test("generates scrambles and forwards presets to the worker", async () => {
  const { client, implementation } = setup();
  expect(await client.generate()).toBe("R U' R'");
  expect(await client.generate("")).toBe("");
  expect(implementation.generate).toHaveBeenCalledWith("");
});

test("propagates worker exceptions and can make another call", async () => {
  const { client } = setup({
    async generate(preset) {
      if (preset === "R") throw new Error("This scramble does not leave the white cross solved");
      return preset ?? "";
    },
  });
  await expect(client.generate("R")).rejects.toThrow(
    "This scramble does not leave the white cross solved",
  );
  expect(await client.generate("")).toBe("");
});

test("disposing rejects pending and future calls and terminates only once", async () => {
  const { client, terminate } = setup({ generate: () => new Promise(() => {}) });
  const pending = client.generate();
  const rejection = expect(pending).rejects.toMatchObject({ name: "AbortError" });
  client.dispose();
  client.dispose();
  await rejection;
  await expect(client.generate()).rejects.toMatchObject({ name: "AbortError" });
  expect(terminate).toHaveBeenCalledTimes(1);
});

test("worker crashes reject pending calls instead of leaving them hanging", async () => {
  const { client, worker, terminate } = setup({ generate: () => new Promise(() => {}) });
  const pending = client.generate();
  const rejection = expect(pending).rejects.toThrow("The cube worker could not start");
  worker.dispatchEvent(new Event("error"));
  await rejection;
  expect(terminate).toHaveBeenCalledTimes(1);
});

test("unreadable worker messages reject pending calls", async () => {
  const { client, worker } = setup({ generate: () => new Promise(() => {}) });
  const pending = client.generate();
  const rejection = expect(pending).rejects.toThrow(
    "The cube worker returned an unreadable response",
  );
  worker.dispatchEvent(new Event("messageerror"));
  await rejection;
});
