# @devkit/worker

Runs tool functions in a Web Worker, so heavy work doesn't freeze the page. Based on [Comlink](https://github.com/GoogleChromeLabs/comlink).

The worker, `apps/web/src/tools/<id>/worker.ts`:

```ts
import { formatJson } from "@devkit/tools-json";
import { exposeTasks } from "@devkit/worker/expose";

const tasks = {
  format: (text: string, { progress }: TaskContext) => formatJson(text),
};
export type FormatterTasks = typeof tasks;

exposeTasks(tasks);
```

The page:

```ts
const runner = new TaskRunner<FormatterTasks>(
  () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
);

const result = await runner.run("format", text, { signal, timeoutMs: 30_000, onProgress });
```

- A task takes one input and returns a `Result`. Both are copied between the threads, so they can't contain functions or class instances.
- `run` never rejects. Besides the task's own errors, the result can have the code `cancelled`, `timeout` or `worker-failed` (`WORKER_ERRORS`).
- One task runs at a time: a new one cancels the one before it. Use a second runner for work in parallel.
- Cancelling ends the worker, so it also stops code that never pauses. The next task starts a new one.
- Call `dispose()` when the tool is closed.
- Tests can use a real thread of Node: `createNodeWorker` and `exposeInNode` from `@devkit/worker/test`.
- In React, use the hook `useTaskRunner` of the web app; it does that for you.
