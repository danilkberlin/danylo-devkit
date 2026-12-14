import type { Result } from "@devkit/core";
import { formatSql, minifySql } from "@devkit/tools-sql";

import type { Settings } from "./settings";

export type Mode = "format" | "minify";

export interface Request extends Settings {
  mode: Mode;
  text: string;
}

/** Longer texts are handled in a worker: formatting takes about 0.1 s for this many characters. */
export const WORKER_THRESHOLD = 20_000;

/** Runs the tool, on the page or in the worker. */
export function execute({ mode, text, ...options }: Request): Result<string> {
  return mode === "format" ? formatSql(text, options) : minifySql(text, options);
}
