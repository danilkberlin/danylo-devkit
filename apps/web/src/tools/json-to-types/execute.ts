import { ok, type Result } from "@devkit/core";
import {
  emitJava,
  emitPhp,
  emitPython,
  emitTypeScript,
  emitZod,
  type InferOptions,
  inferTypes,
  JAVA_RESERVED_NAMES,
  PHP_RESERVED_NAMES,
  PYTHON_RESERVED_NAMES,
  type TypeModel,
  TYPESCRIPT_RESERVED_NAMES,
} from "@devkit/tools-json";

import type { Settings } from "./settings";

export interface Request extends Settings {
  text: string;
  rootName: string;
}

/** Longer texts are handled in a worker, so that the page doesn't freeze. */
export const WORKER_THRESHOLD = 200_000;

/** Runs the tool, on the page or in the worker. */
export function execute({ text, rootName, ...settings }: Request): Result<string> {
  const { nullAsMissing } = settings;
  const inferred = inferTypes([text], { rootName, nullAsMissing, ...namesFor(settings) });
  return inferred.ok ? ok(emit(inferred.value, settings), inferred.warnings) : inferred;
}

/** Which names the language allows. */
function namesFor({ target, pythonNaming, phpNaming }: Settings): InferOptions {
  switch (target) {
    case "typescript":
    case "zod":
      return { reservedNames: TYPESCRIPT_RESERVED_NAMES };
    case "python":
      return { reservedNames: PYTHON_RESERVED_NAMES, propertyNaming: pythonNaming };
    case "php":
      return { reservedNames: PHP_RESERVED_NAMES, propertyNaming: phpNaming, ignoreCase: true };
    case "java":
      // On some systems, files of classes can't differ in upper and lower case only.
      return { reservedNames: JAVA_RESERVED_NAMES, propertyNaming: "camel", ignoreCase: true };
  }
}

function emit(model: TypeModel, settings: Settings): string {
  const { declaration, exported, javaStyle, jackson } = settings;
  switch (settings.target) {
    case "typescript":
      return emitTypeScript(model, { declaration, exported });
    case "zod":
      return emitZod(model, { exported });
    case "python":
      return emitPython(model);
    case "php":
      return emitPhp(model);
    case "java":
      return emitJava(model, { style: javaStyle, jackson });
  }
}
