import { expect, test } from "vitest";

import { type ArrayStrategy, diffJson } from "./diff";

/** An array of small objects. Every tenth one is new, and every seventh one has changed. */
function list(changed: boolean): string {
  const items = Array.from({ length: 25_000 }, (_, id) => ({
    id: changed && id % 10 === 0 ? -id : id,
    name: "Item name",
    active: changed && id % 7 === 0,
  }));
  return JSON.stringify(items);
}

test("100k nodes", { timeout: 120_000 }, async ({ bench }) => {
  const left = list(false);
  const right = list(true);
  const options = { iterations: 10, time: 0, warmupIterations: 1, warmupTime: 0 };
  for (const arrays of ["index", "key", "lcs"] satisfies ArrayStrategy[])
    await bench(arrays, () => {
      expect(diffJson(left, right, { arrays }).ok).toBe(true);
    }).run(options);
});
