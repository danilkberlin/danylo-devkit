import { exposeTasks } from "@devkit/worker/expose";

import { execute } from "./execute";

const tasks = { execute };
export type DiffTasks = typeof tasks;

exposeTasks(tasks);
