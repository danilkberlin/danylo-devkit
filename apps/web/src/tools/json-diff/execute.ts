import { diffJson, type DiffOptions, type DiffResult } from "@devkit/tools-json";

export interface Request extends DiffOptions {
  left: string;
  right: string;
}

/** Longer texts, both together, are compared in a worker, so that the page doesn't freeze. */
export const WORKER_THRESHOLD = 500_000;

/** Runs the tool, on the page or in the worker. */
export function execute({ left, right, ...options }: Request): DiffResult {
  return diffJson(left, right, options);
}
