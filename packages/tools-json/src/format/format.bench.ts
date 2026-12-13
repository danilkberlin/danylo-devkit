import { expect, test } from "vitest";

import { formatJson, minifyJson } from "./format";

const ITEM = '{"id":1234567890,"name":"Item name","price":49.90,"active":true,"tags":["a","b"]}';

/** An array of small objects, `megabytes` MB long. */
function largeJson(megabytes: number): string {
  const count = Math.floor((megabytes * 1024 * 1024 - 1) / (ITEM.length + 1));
  return `[${Array.from({ length: count }, () => ITEM).join(",")}]`;
}

// Large inputs take up to a second each, so a few rounds have to do.
test.for([
  { megabytes: 1, iterations: 30 },
  { megabytes: 10, iterations: 8 },
  { megabytes: 50, iterations: 3 },
])("$megabytes MB", { timeout: 300_000 }, async ({ megabytes, iterations }, { bench }) => {
  const text = largeJson(megabytes);
  const options = { iterations, time: 0, warmupIterations: 1, warmupTime: 0 };

  await bench("format", () => {
    expect(formatJson(text).ok).toBe(true);
  }).run(options);
  await bench("minify", () => {
    expect(minifyJson(text).ok).toBe(true);
  }).run(options);
  await bench("format with sorted keys", () => {
    expect(formatJson(text, { sortKeys: true }).ok).toBe(true);
  }).run(options);
});
