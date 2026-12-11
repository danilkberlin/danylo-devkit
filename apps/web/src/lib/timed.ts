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

export function formatDuration(ms: number): string {
  if (ms < 1) return "less than 1 ms";
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}
