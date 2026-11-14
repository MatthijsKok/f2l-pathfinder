import { expose, releaseProxy } from "comlink";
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
    async solve(_scramble, _advanced, onProgress) {
      try {
        await onProgress(2048);
        return { status: "limit", expanded: 2048, visited: 4096 };
      } finally {
        onProgress[releaseProxy]();
      }
    },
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

test("calls typed worker methods and forwards progress", async () => {
  const { client, implementation } = setup();
  expect(await client.generate()).toBe("R U' R'");
  expect(await client.generate("")).toBe("");
  expect(implementation.generate).toHaveBeenCalledWith("");

  const onProgress = vi.fn();
  expect(await client.solve("R U' R'", true, onProgress)).toEqual({
    status: "limit",
    expanded: 2048,
    visited: 4096,
  });
  expect(onProgress).toHaveBeenCalledWith(2048);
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
