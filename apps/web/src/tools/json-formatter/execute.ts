import type { Result } from "@devkit/core";
import { formatJson, minifyJson } from "@devkit/tools-json";
import type { TaskContext } from "@devkit/worker";

import type { Settings } from "./settings";

export type Mode = "format" | "minify";

export interface Request extends Omit<Settings, "view"> {
  mode: Mode;
  text: string;
}

/** Longer texts are handled in a worker, so that the page doesn't freeze. */
export const WORKER_THRESHOLD = 1_000_000;

/** Runs the tool, on the page or in the worker. */
export function execute(
  { mode, text, indent, sortKeys }: Request,
  context?: TaskContext,
): Result<string> {
  const options = { sortKeys, onProgress: context?.progress };
  return mode === "format" ? formatJson(text, { ...options, indent }) : minifyJson(text, options);
}
