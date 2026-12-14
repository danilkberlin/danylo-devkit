import { exposeTasks } from "@devkit/worker/expose";

import { execute } from "./execute";

const tasks = { execute };
export type FormatterTasks = typeof tasks;

exposeTasks(tasks);
