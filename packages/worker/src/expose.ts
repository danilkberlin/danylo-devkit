import { type Endpoint, expose } from "comlink";

import type { Result } from "@devkit/core";

import type { Task, Tasks } from "./task";

/** What the worker offers to the runner. */
export interface TaskHost {
  run: (
    name: string,
    input: unknown,
    onProgress: (done: number) => unknown,
  ) => Promise<Result<unknown>>;
}

/** At most one progress message per this many milliseconds, so they can't slow down a task. */
const PROGRESS_INTERVAL = 50;

/** Makes tasks available to a `TaskRunner`. Call it once, in the worker's file. */
export function exposeTasks(tasks: Tasks, endpoint?: Endpoint): void {
  const host: TaskHost = {
    run: async (name, input, onProgress) => {
      const task = tasks[name] as Task<unknown> | undefined;
      if (!task) throw new Error(`The worker has no task "${name}".`);

      let reportedAt = -Infinity;
      return task(input, {
        progress: (done) => {
          const now = performance.now();
          if (now - reportedAt < PROGRESS_INTERVAL) return;
          reportedAt = now;
          void onProgress(done);
        },
      });
    },
  };
  expose(host, endpoint);
}
