import type { Result } from "@devkit/core";

export interface Run<T> {
  result: Result<T>;
  durationMs: number;
}

/** Runs a tool function and measures it, for `StatusPanel`. */
export function timed<T>(fn: () => Result<T>): Run<T> {
  const start = performance.now();
  const result = fn();
  return { result, durationMs: performance.now() - start };
}
