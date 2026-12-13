import type { Result } from "@devkit/core";

export interface TaskContext {
  /** Reports how much is done, from 0 to 1. */
  progress: (done: number) => void;
}

/** A tool function that runs in a worker. Input and value must be structured-cloneable. */
export type Task<Input = never, Value = unknown> = (
  input: Input,
  context: TaskContext,
) => Result<Value> | Promise<Result<Value>>;

/** The tasks of one worker, by name. */
export type Tasks = Record<string, Task>;

export type TaskInput<T extends Task> = Parameters<T>[0];

export type TaskValue<T extends Task> =
  Awaited<ReturnType<T>> extends Result<infer Value> ? Value : never;
