import { Worker as Thread } from "node:worker_threads";

import nodeEndpoint from "comlink/dist/esm/node-adapter.mjs";

/** A Node thread with the parts of the browser's `Worker` that the runner uses. */
export function createNodeWorker(): Worker {
  const thread = new Thread(new URL("./worker.ts", import.meta.url));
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
