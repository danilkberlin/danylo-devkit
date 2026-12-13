import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { jsonPath } from "../tree/path";
import { buildTree, type JsonTree } from "../tree/tree";
import { ignoredNodes, parsePattern, type Step } from "./ignore";

function build(value: unknown): JsonTree {
  const tree = buildTree(JSON.stringify(value));
  if (!tree) throw new Error("too many nodes");
  return tree;
}

function parse(pattern: string): Step {
  const step = parsePattern(pattern);
  if (!step) throw new Error(`invalid pattern ${pattern}`);
  return step;
}

/** Paths of the nodes that the patterns ignore. */
function ignoredPaths(value: unknown, ...patterns: string[]): string[] {
  const tree = build(value);
  return [...ignoredNodes(tree, patterns.map(parse)).entries()]
    .filter(([, ignored]) => ignored === 1)
    .map(([node]) => jsonPath(tree, node));
}

const DOCUMENT = {
  id: 1,
  users: [
    { id: 2, created_at: "x", address: { id: 3 } },
    { id: 4, updated_at: "y" },
  ],
  meta: { id: 5, "a.b": 6, tags: ["t"] },
};

describe("ignore patterns", () => {
  it.each<[string, string[]]>([
    ["$.id", ["$.id"]],
    ["id", ["$.id", "$.users[0].id", "$.users[0].address.id", "$.users[1].id", "$.meta.id"]],
    ["address.id", ["$.users[0].address.id"]],
    ["$.users[*].id", ["$.users[0].id", "$.users[1].id"]],
    ["$.users[1]", ["$.users[1]"]],
    ["[0]", ["$.users[0]", "$.meta.tags[0]"]],
    ["*_at", ["$.users[0].created_at", "$.users[1].updated_at"]],
    ["$.users.*.c*ed_*t", ["$.users[0].created_at"]],
    ["$.users..id", ["$.users[0].id", "$.users[0].address.id", "$.users[1].id"]],
    ["$.users.**.id", ["$.users[0].id", "$.users[0].address.id", "$.users[1].id"]],
    ["$..[0]", ["$.users[0]", "$.meta.tags[0]"]],
    ["$.meta.**", ["$.meta.id", "$.meta['a.b']", "$.meta.tags"]],
    ["$.meta['a.b']", ["$.meta['a.b']"]],
    ['["a.b"]', ["$.meta['a.b']"]],
    ["$.*", ["$.id", "$.users", "$.meta"]],
    ["ID", []],
    ["*idd", []],
  ])("%s", (pattern, paths) => {
    expect(ignoredPaths(DOCUMENT, pattern)).toEqual(paths);
  });

  it("combines patterns", () => {
    expect(ignoredPaths(DOCUMENT, "$.id", "$.meta", "meta.id")).toEqual(["$.id", "$.meta"]);
  });

  it("doesn't let the parts around a * overlap", () => {
    expect(ignoredPaths({ aba: 1, ababa: 2 }, "aba*ba")).toEqual(["$.ababa"]);
  });

  it.each(["$", "", "$.", "a.", "$id", "a[", "a[-1]", "a[x]", "a.[0]", "a]", "$[?@.a]", "a[0]b"])(
    "rejects “%s”",
    (pattern) => {
      expect(parsePattern(pattern)).toBeNull();
    },
  );

  it("rejects broken escape sequences", () => {
    expect(parsePattern(String.raw`$['\x']`)).toBeNull();
  });

  it("accepts every path that the tree view copies", () => {
    fc.assert(
      fc.property(fc.string({ unit: "binary" }), fc.nat(3), (key, index) => {
        const value = { [key]: [0, 1, 2, 3], other: 1 };
        const tree = build(value);
        // The array is the first or, when the key is `other`, not there at all.
        const node = tree.types.indexOf("array");
        if (node === -1) return;
        const path = jsonPath(tree, node + 1 + index);
        expect(ignoredPaths(value, path)).toEqual([path]);
      }),
    );
  });
});
