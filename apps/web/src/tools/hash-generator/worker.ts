import { hashBlob, type HashOptions } from "@devkit/tools-security";
import type { TaskContext } from "@devkit/worker";
import { exposeTasks } from "@devkit/worker/expose";

const tasks = {
  hash: ({ blob, options }: { blob: Blob; options: HashOptions }, { progress }: TaskContext) =>
    hashBlob(blob, options, progress),
};
export type HashTasks = typeof tasks;

exposeTasks(tasks);
