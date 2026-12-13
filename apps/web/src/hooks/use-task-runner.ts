"use client";

import { useEffect, useRef, useState } from "react";

import {
  type RunOptions,
  type TaskInput,
  TaskRunner,
  type Tasks,
  type TaskValue,
} from "@devkit/worker";

import type { Run } from "@/lib/timed";

interface TaskRunnerState<T extends Tasks> {
  /** Runs a task and measures it, for `StatusPanel`. Cancels the task before it. */
  run: <Name extends keyof T & string>(
    name: Name,
    input: TaskInput<T[Name]>,
    options?: Pick<RunOptions, "timeoutMs">,
  ) => Promise<Run<TaskValue<T[Name]>>>;
  cancel: () => void;
  /** Progress of the running task, from 0 to 1; `null` when none is running. */
  progress: number | null;
}

/**
 * Runs heavy tool functions in a worker while the component is mounted.
 * Write `new Worker(new URL("./worker.ts", import.meta.url))` at the call: the bundler looks for it.
 */
export function useTaskRunner<T extends Tasks>(createWorker: () => Worker): TaskRunnerState<T> {
  const [runner] = useState(() => new TaskRunner<T>(createWorker));
  const [progress, setProgress] = useState<number | null>(null);
  const runs = useRef(0);

  useEffect(
    () => () => {
      runner.dispose();
    },
    [runner],
  );

  return {
    run: async (name, input, options) => {
      const id = ++runs.current;
      setProgress(0);
      const start = performance.now();
      const result = await runner.run(name, input, { ...options, onProgress: setProgress });
      // The next run may have started already, and cancelled this one.
      if (id === runs.current) setProgress(null);
      return { result, durationMs: performance.now() - start };
    },
    cancel: () => {
      runner.cancel();
    },
    progress,
  };
}
