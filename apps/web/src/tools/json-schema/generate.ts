import { ok, type Result } from "@devkit/core";
import { generateJsonSchema } from "@devkit/tools-json";

import type { Settings } from "./settings";

export interface GenerateRequest extends Settings {
  text: string;
  title: string;
}

/** Longer texts are handled in the worker, so that the page doesn't freeze. */
export const WORKER_THRESHOLD = 200_000;

/** Writes the schema of a JSON text, on the page or in the worker. */
export function generate({
  text,
  title,
  enums,
  minSamples,
  maxDistinct,
  ...options
}: GenerateRequest): Result<string> {
  const result = generateJsonSchema([text], {
    ...options,
    title: title.trim(),
    enums: enums && { minSamples, maxDistinct },
  });
  return result.ok ? ok(`${JSON.stringify(result.value, null, 2)}\n`, result.warnings) : result;
}
