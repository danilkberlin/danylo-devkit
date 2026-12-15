import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createNodeWorker } from "../test/node-worker.ts";
import type { TestTasks } from "../test/worker.ts";
import { TaskRunner } from "./runner";

const createWorker = vi.fn(() => createNodeWorker(new URL("../test/worker.ts", import.meta.url)));
let runner: TaskRunner<TestTasks>;

beforeEach(() => {
  createWorker.mockClear();
  runner = new TaskRunner<TestTasks>(createWorker);
});

afterEach(() => {
  runner.dispose();
  vi.restoreAllMocks();
});

const cancelled = { ok: false, error: { code: "cancelled", severity: "info" } };
const error = (code: string) => ({ ok: false, error: { code, severity: "error" } });

describe("TaskRunner", () => {
  it("returns what the task returns, and reuses the worker", async () => {
    expect(await runner.run("double", 21)).toEqual({ ok: true, value: 42, warnings: [] });
    expect(await runner.run("reject", "No.")).toMatchObject(error("bad-input"));
    expect(createWorker).toHaveBeenCalledTimes(1);
  });

  it("reports progress, but not on every call", async () => {
    const onProgress = vi.fn<(done: number) => void>();
    expect(await runner.run("block", 300, { onProgress })).toMatchObject({ ok: true });

    const values = onProgress.mock.calls.map(([done]) => done);
    expect(values.length).toBeGreaterThan(1);
    expect(values.length).toBeLessThanOrEqual(7);
    expect(values).toEqual(values.toSorted((a, b) => a - b));
  });

  it("stops a busy task when its signal is aborted", async () => {
    const controller = new AbortController();
    const result = runner.run("block", 60_000, {
      signal: controller.signal,
      onProgress: () => {
        controller.abort();
      },
    });

    expect(await result).toMatchObject(cancelled);
    // The next task gets a new worker.
    expect(await runner.run("double", 1)).toMatchObject({ value: 2 });
    expect(createWorker).toHaveBeenCalledTimes(2);
  });

  it("doesn't start when the signal is already aborted", async () => {
    const signal = AbortSignal.abort();
    expect(await runner.run("double", 1, { signal })).toMatchObject(cancelled);
    expect(createWorker).not.toHaveBeenCalled();
  });

  it("stops a task after its timeout", async () => {
    const result = await runner.run("block", 60_000, { timeoutMs: 200 });
    expect(result).toMatchObject(error("timeout"));
    expect(result).toHaveProperty("error.message", "Stopped after 0.2 seconds.");
  });

  it("cancels the running task when a new one starts", async () => {
    const first = runner.run("block", 60_000);
    const second = runner.run("double", 2);
    expect(await first).toMatchObject(cancelled);
    expect(await second).toMatchObject({ value: 4 });
  });

  it("cancels the running task when it is disposed", async () => {
    const result = runner.run("block", 60_000);
    runner.dispose();
    expect(await result).toMatchObject(cancelled);
  });

  it.each([
    ["throws", "bug"],
    ["doesn't exist", "missing"],
  ])("fails when the task %s, and logs why", async (_, name) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await runner.run(name as "bug", undefined as never)).toMatchObject(
      error("worker-failed"),
    );
    expect(log).toHaveBeenCalledWith(expect.any(Error));
  });

  it("fails when the worker crashes", async () => {
    expect(await runner.run("crash", undefined as never)).toMatchObject(error("worker-failed"));
    expect(await runner.run("double", 3)).toMatchObject({ value: 6 });
  });

  it("fails when the worker can't be created", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    createWorker.mockImplementationOnce(() => {
      throw new Error("blocked");
    });
    expect(await runner.run("double", 1)).toMatchObject(error("worker-failed"));
  });
});
