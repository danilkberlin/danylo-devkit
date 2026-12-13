import { expect, test } from "vitest";

import { buildTree, searchTree, visibleNodes } from "./tree";

test("100k nodes", async ({ bench }) => {
  const item = '{"id":1234567890,"name":"Item name","active":true}';
  const text = `[${Array.from({ length: 25_000 }, () => item).join(",")}]`;
  const tree = buildTree(text);
  if (!tree) throw new Error("too many nodes");
  expect(tree.types).toHaveLength(100_001);

  await bench("build", () => void buildTree(text)).run();
  await bench("list visible nodes", () => void visibleNodes(tree, new Set([1]))).run();
  await bench("search", () => void searchTree(tree, "item")).run();
});
