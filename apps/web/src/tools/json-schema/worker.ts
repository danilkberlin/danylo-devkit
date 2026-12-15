import { validateJson } from "@devkit/tools-json";
import { exposeTasks } from "@devkit/worker/expose";

import { generate } from "./generate";

const tasks = {
  generate,
  // Only here, never on the page: Ajv is big, and a pattern in a schema can take very long.
  validate: ({ data, schema }: { data: string; schema: string }) => validateJson(data, schema),
};
export type SchemaTasks = typeof tasks;

exposeTasks(tasks);
