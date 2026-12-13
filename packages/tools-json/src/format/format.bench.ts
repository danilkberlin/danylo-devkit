import { expect, test } from "vitest";

import { formatJson, minifyJson } from "./format";

const ITEM = '{"id":1234567890,"name":"Item name","price":49.90,"active":true,"tags":["a","b"]}';

/** An array of small objects with about `megabytes` million characters. */
function largeJson(megabytes: number): string {
  const count = Math.ceil((megabytes * 1_000_000) / (ITEM.length + 1));
  return `[${Array.from({ length: count }, () => ITEM).join(",")}]`;
}

test("1 MB", async ({ bench }) => {
  const text = largeJson(1);

  await bench("format", () => {
    expect(formatJson(text).ok).toBe(true);
  }).run();
  await bench("minify", () => {
    expect(minifyJson(text).ok).toBe(true);
  }).run();
  await bench("format with sorted keys", () => {
    expect(formatJson(text, { sortKeys: true }).ok).toBe(true);
  }).run();
});
