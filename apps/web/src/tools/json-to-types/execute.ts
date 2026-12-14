import { ok, type Result } from "@devkit/core";
import { emitTypeScript, emitZod, inferTypes, TYPESCRIPT_RESERVED_NAMES } from "@devkit/tools-json";

import type { Settings } from "./settings";

export interface Request extends Settings {
  text: string;
  rootName: string;
}

/** Longer texts are handled in a worker, so that the page doesn't freeze. */
export const WORKER_THRESHOLD = 200_000;

/** Runs the tool, on the page or in the worker. */
export function execute({
  text,
  rootName,
  target,
  declaration,
  exported,
  nullAsMissing,
}: Request): Result<string> {
  const inferred = inferTypes([text], {
    rootName,
    nullAsMissing,
    reservedNames: TYPESCRIPT_RESERVED_NAMES,
  });
  if (!inferred.ok) return inferred;
  const { value: model, warnings } = inferred;
  const code =
    target === "zod"
      ? emitZod(model, { exported })
      : emitTypeScript(model, { declaration, exported });
  return ok(code, warnings);
}
