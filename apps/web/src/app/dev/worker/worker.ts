import { ok } from "@devkit/core";
import type { TaskContext } from "@devkit/worker";
import { exposeTasks } from "@devkit/worker/expose";

const tasks = {
  /** Blocks its thread, like a parser with a large input. */
  block: (milliseconds: number, { progress }: TaskContext) => {
    const start = performance.now();
    for (;;) {
      const elapsed = performance.now() - start;
      if (elapsed >= milliseconds) return ok(milliseconds);
      progress(elapsed / milliseconds);
    }
  },
};
export type DemoTasks = typeof tasks;

exposeTasks(tasks);
