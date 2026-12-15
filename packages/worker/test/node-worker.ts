// For packages that import this file: their tsconfig does not include the declaration.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./node-adapter.d.ts" />
import { parentPort, Worker as Thread } from "node:worker_threads";

import nodeEndpoint from "comlink/dist/esm/node-adapter.mjs";

import { exposeTasks } from "../src/expose.ts";
import type { Tasks } from "../src/task.ts";

/** `exposeTasks` for a file that `createNodeWorker` starts. */
export function exposeInNode(tasks: Tasks): void {
  if (parentPort) exposeTasks(tasks, nodeEndpoint(parentPort));
}

/**
 * A Node thread with the parts of the browser's `Worker` that the runner uses. Node runs the file
 * directly, so its imports need file extensions.
 */
export function createNodeWorker(file: URL): Worker {
  const thread = new Thread(file);
  const messages = nodeEndpoint(thread);
  const errors = new EventTarget();
  thread.on("error", () => {
    errors.dispatchEvent(new Event("error"));
  });
  const on =
    (method: "addEventListener" | "removeEventListener") =>
    (type: string, listener: EventListener) => {
      (type === "error" ? errors : messages)[method](type, listener);
    };

  return {
    postMessage: messages.postMessage.bind(messages),
    addEventListener: on("addEventListener"),
    removeEventListener: on("removeEventListener"),
    terminate: () => void thread.terminate(),
  } as unknown as Worker;
}
