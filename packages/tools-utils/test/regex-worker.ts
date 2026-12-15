/** The regex tasks in a real thread. Node runs this file directly. */
import { registerHooks } from "node:module";

import { exposeInNode } from "@devkit/worker/test";

// Node needs the file extensions that a bundler adds.
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.{1,2}\/(?!.*\.ts$)/.test(specifier) ? `${specifier}.ts` : specifier, context),
});

const { regexTasks } = await import("../src/regex/run.ts");
exposeInNode(regexTasks);
