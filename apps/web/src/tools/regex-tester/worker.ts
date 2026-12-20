import { regexTasks } from "@devkit/tools-utils";
import { exposeTasks } from "@devkit/worker/expose";

// Never on the page: a pattern such as “(a+)+$” can run for years.
export type RegexTasks = typeof regexTasks;

exposeTasks(regexTasks);
