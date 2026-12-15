import { afterAll, describe, expect, it } from "vitest";

import { TaskRunner, WORKER_ERRORS } from "@devkit/worker";
import { createNodeWorker } from "@devkit/worker/test";

import type { regexTasks } from "./run";
import { explainTimeout, REGEX_TIMEOUT_MS } from "./timeout";

describe("explainTimeout", () => {
  it("shows the part that repeats a repetition", () => {
    const error = explainTimeout({ pattern: "^(a+)+$", flags: "" }, 2000);
    expect(error).toMatchObject({
      code: "regex-timeout",
      message: "Stopped after 2 seconds: the pattern needs too many steps for this text.",
      line: 1,
      column: 2,
    });
    expect(error.hint).toContain("“(a+)+”: it repeats something that can repeat itself");
    expect(error.hint).toContain("catastrophic backtracking");
  });

  it("gives general advice for other patterns", () => {
    const error = explainTimeout({ pattern: "(a|a)*$", flags: "" }, 500);
    expect(error.message).toContain("0.5 seconds");
    expect(error.hint).toContain("alternatives of a repeated group");
    expect(error).not.toHaveProperty("line");
  });
});

describe("the tasks in a worker", () => {
  const runner = new TaskRunner<typeof regexTasks>(() =>
    createNodeWorker(new URL("../../test/regex-worker.ts", import.meta.url)),
  );
  afterAll(() => {
    runner.dispose();
  });
  const run = (request: { pattern: string; flags: string; text: string }) =>
    runner.run("match", request, { timeoutMs: REGEX_TIMEOUT_MS });

  it.each(["(a+)+$", "(a|a)*$", "(.*)*x"])("stops %s, and works again afterwards", async (evil) => {
    // It would take years: each "a" doubles the number of steps.
    const text = `${"a".repeat(60)}!`;
    const start = performance.now();
    const result = await run({ pattern: evil, flags: "", text });
    expect(result).toMatchObject({ ok: false, error: { code: WORKER_ERRORS.timeout } });
    expect(performance.now() - start).toBeLessThan(REGEX_TIMEOUT_MS + 3000);

    expect(await run({ pattern: "a(!)", flags: "g", text })).toMatchObject({
      value: { matches: [{ start: 59, end: 61, groups: [{ start: 60, end: 61 }] }], total: 1 },
    });
  });

  it("can replace and split", async () => {
    const request = { pattern: ",", flags: "g", text: "a,b" };
    expect(await runner.run("replace", { ...request, replacement: ";" })).toMatchObject({
      value: { output: "a;b" },
    });
    expect(await runner.run("split", request)).toMatchObject({ value: { totalParts: 2 } });
  });
});
