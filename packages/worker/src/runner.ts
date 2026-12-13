import { proxy, releaseProxy, type Remote, wrap } from "comlink";

import { type Err, err, type Result } from "@devkit/core";

import type { TaskHost } from "./expose";
import type { TaskInput, Tasks, TaskValue } from "./task";

export interface RunOptions {
  /** Cancels the task when aborted. */
  signal?: AbortSignal;
  /** Stops the task after this many milliseconds. No limit by default. */
  timeoutMs?: number;
  /** Called with the part that is done, from 0 to 1. */
  onProgress?: (done: number) => void;
}

/** `code` of the errors that come from the runner, not from the task. */
export const WORKER_ERRORS = {
  cancelled: "cancelled",
  timeout: "timeout",
  failed: "worker-failed",
} as const;

interface Connection {
  worker: Worker;
  host: Remote<TaskHost>;
}

/**
 * Runs tasks in a worker, one at a time: a new task cancels the one before it.
 * The worker starts with the first task and is reused until a task has to be stopped.
 */
export class TaskRunner<T extends Tasks> {
  private connection: Connection | null = null;
  private stopCurrent: ((reason: Err) => void) | null = null;

  /** `createWorker` is usually `() => new Worker(new URL("./worker.ts", import.meta.url))`. */
  constructor(private readonly createWorker: () => Worker) {}

  /** Never rejects: whatever goes wrong is an `Err`, see `WORKER_ERRORS`. */
  run<Name extends keyof T & string>(
    name: Name,
    input: TaskInput<T[Name]>,
    { signal, timeoutMs, onProgress }: RunOptions = {},
  ): Promise<Result<TaskValue<T[Name]>>> {
    this.cancel();
    if (signal?.aborted) return Promise.resolve(cancelled());

    return new Promise((resolve) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let connection: Connection | null = null;

      const settle = (result: Result<unknown>) => {
        if (this.stopCurrent !== stop) return;
        this.stopCurrent = null;
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        connection?.worker.removeEventListener("error", onError);
        resolve(result as Result<TaskValue<T[Name]>>);
      };
      // A busy worker doesn't read messages, so ending it is the only way to stop a task.
      const stop = (reason: Err) => {
        this.disconnect();
        settle(reason);
      };
      const onAbort = () => {
        stop(cancelled());
      };
      const onError = () => {
        stop(failed());
      };
      // Bad input is an `Err`, so an exception is a bug: show developers what happened.
      const onThrown = (error: unknown) => {
        console.error(error);
        onError();
      };

      this.stopCurrent = stop;
      signal?.addEventListener("abort", onAbort);
      if (timeoutMs !== undefined) {
        timer = setTimeout(() => {
          stop(timedOut(timeoutMs));
        }, timeoutMs);
      }

      try {
        connection = this.connect();
        connection.worker.addEventListener("error", onError);
        const report = proxy((done: number) => {
          if (this.stopCurrent === stop) onProgress?.(done);
        });
        connection.host.run(name, input, report).then(settle, onThrown);
      } catch (error) {
        onThrown(error);
      }
    });
  }

  /** Stops the running task, if any. Its result is the error `cancelled`. */
  cancel(): void {
    this.stopCurrent?.(cancelled());
  }

  /** Stops the running task and the worker. A later `run` starts a new worker. */
  dispose(): void {
    this.cancel();
    this.disconnect();
  }

  private connect(): Connection {
    if (!this.connection) {
      const worker = this.createWorker();
      this.connection = { worker, host: wrap<TaskHost>(worker) };
    }
    return this.connection;
  }

  private disconnect(): void {
    this.connection?.host[releaseProxy]();
    this.connection?.worker.terminate();
    this.connection = null;
  }
}

function cancelled(): Err {
  // Nothing is wrong: the user, or a newer run, wanted it.
  return {
    ok: false,
    error: { code: WORKER_ERRORS.cancelled, message: "Cancelled.", severity: "info" },
  };
}

function timedOut(timeoutMs: number): Err {
  return err({
    code: WORKER_ERRORS.timeout,
    message: `Stopped after ${timeoutMs / 1000} seconds.`,
    hint: "Try a smaller input.",
  });
}

function failed(): Err {
  return err({
    code: WORKER_ERRORS.failed,
    message: "The tool stopped unexpectedly.",
    hint: "Try again, or use a smaller input: the browser may have run out of memory.",
  });
}
