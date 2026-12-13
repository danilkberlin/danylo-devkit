/** The tasks of the tests, in a real thread. Node runs this file directly. */
import { parentPort } from "node:worker_threads";

import nodeEndpoint from "comlink/dist/esm/node-adapter.mjs";

import { exposeTasks } from "../src/expose.ts";
import type { TaskContext } from "../src/task.ts";

const tasks = {
  double: (value: number) => ({ ok: true as const, value: value * 2, warnings: [] }),
  reject: (message: string) => ({
    ok: false as const,
    error: { code: "bad-input", message, severity: "error" as const },
  }),
  /** Keeps the thread busy, reporting progress all the time. */
  block: (milliseconds: number, { progress }: TaskContext) => {
    const start = performance.now();
    for (;;) {
      const elapsed = performance.now() - start;
      if (elapsed >= milliseconds) break;
      progress(elapsed / milliseconds);
    }
    return { ok: true as const, value: "done", warnings: [] };
  },
  bug: (): never => {
    throw new TypeError("bug");
  },
  crash: async () => {
    setTimeout(() => {
      throw new Error("crash");
    });
    return new Promise<never>(() => undefined);
  },
};
export type TestTasks = typeof tasks;

if (parentPort) exposeTasks(tasks, nodeEndpoint(parentPort));
