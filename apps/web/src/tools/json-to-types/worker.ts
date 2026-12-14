import { exposeTasks } from "@devkit/worker/expose";

import { execute } from "./execute";

const tasks = { execute };
export type TypesTasks = typeof tasks;

exposeTasks(tasks);
