import fc from "fast-check";
import { query } from "jsonpath-rfc9535";
import { describe, expect, it } from "vitest";

import { formatJson, MAX_DEPTH } from "../format/format";
import { jsonPath, jsPath } from "./path";
import {
  buildTree,
  collapsibleNodes,
  copyableValue,
  type JsonTree,
  keyOf,
  searchTree,
  valueText,
  visibleNodes,
} from "./tree";

function build(json: string): JsonTree {
  const tree = buildTree(json);
  if (!tree) throw new Error("too many nodes");
  return tree;
}

const DOCUMENT = '{"a": [1.0, {"b-c": null}], "d": "x\\"y", "e": {}, "f": true}';
//       nodes: 0   1    2   3 4               5           6        7

describe("buildTree", () => {
  const tree = build(DOCUMENT);

  it("lists the nodes in document order", () => {
    expect(tree.types).toEqual([
      "object",
      "array",
      "number",
      "object",
      "null",
      "string",
      "object",
      "boolean",
    ]);
    expect(tree.parents).toEqual([-1, 0, 1, 1, 3, 0, 0, 0]);
    expect(tree.indexes).toEqual([0, 0, 0, 1, 0, 1, 2, 3]);
    expect(tree.depths).toEqual([0, 1, 2, 2, 3, 1, 1, 1]);
    expect(tree.sizes).toEqual([4, 2, 0, 1, 0, 0, 0, 0]);
    expect(tree.nexts).toEqual([8, 5, 3, 5, 5, 6, 7, 8]);
  });

  it("finds keys and keeps values as written", () => {
    expect(tree.types.map((_, node) => keyOf(tree, node))).toEqual([
      null,
      "a",
      null,
      null,
      "b-c",
      "d",
      "e",
      "f",
    ]);
    expect([0, 1, 2, 5, 6].map((node) => valueText(tree, node))).toEqual([
      DOCUMENT,
      '[1.0, {"b-c": null}]',
      "1.0",
      '"x\\"y"',
      "{}",
    ]);
  });

  it.each(["1", '"a"', "null", "[]", " {} "])("accepts %s alone", (json) => {
    expect(build(json).types).toHaveLength(1);
    expect(valueText(build(json), 0)).toBe(json.trim());
  });

  it("handles the deepest nesting the formatter allows", () => {
    const tree = build("[".repeat(MAX_DEPTH) + "]".repeat(MAX_DEPTH));
    expect(tree.depths.at(-1)).toBe(MAX_DEPTH - 1);
  });

  it("copies values without the indentation around them, and strings without quotes", () => {
    const formatted = formatJson(DOCUMENT);
    const nested = build(formatted.ok ? formatted.value : "");
    expect(copyableValue(nested, 1)).toBe('[\n  1.0,\n  {\n    "b-c": null\n  }\n]');
    expect(copyableValue(nested, 2)).toBe("1.0");
    expect(copyableValue(nested, 5)).toBe('x"y');
    expect(copyableValue(tree, 1)).toBe('[1.0, {"b-c": null}]');
  });

  it("gives up when there are too many nodes", () => {
    expect(buildTree("[1,2,3]", 4)).not.toBeNull();
    expect(buildTree("[1,2,3,4]", 4)).toBeNull();
  });
});

describe("visibleNodes", () => {
  it("skips what is inside collapsed nodes", () => {
    const tree = build(DOCUMENT);
    expect(visibleNodes(tree, new Set())).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(visibleNodes(tree, new Set([3]))).toEqual([0, 1, 2, 3, 5, 6, 7]);
    expect(visibleNodes(tree, collapsibleNodes(tree))).toEqual([0, 1, 5, 6, 7]);
    expect(visibleNodes(tree, new Set([0]))).toEqual([0]);
  });
});

describe("searchTree", () => {
  const tree = build('{"Name": "Ann", "tags": ["name", 12, "\\u00e9"], "n": {"ok": true}}');

  it.each([
    ["name", [1, 3]],
    ["2", [4]],
    ["É", [5]],
    ["true", [7]],
    ["tags", [2]],
    ["zzz", []],
    ["", []],
  ])("finds %j", (query, nodes) => {
    expect(searchTree(tree, query)).toEqual(nodes);
  });
});

describe("paths", () => {
  it("uses the short notation where it is allowed", () => {
    const tree = build(DOCUMENT);
    expect(jsonPath(tree, 0)).toBe("$");
    expect(jsonPath(tree, 4)).toBe("$.a[1]['b-c']");
    expect(jsPath(tree, 0)).toBe("data");
    expect(jsPath(tree, 4)).toBe('data.a[1]["b-c"]');
  });

  it("escapes keys", () => {
    const tree = build(JSON.stringify({ "it's \"\\\n": 1 }));
    expect(jsonPath(tree, 1)).toBe(`$['it\\'s "\\\\\\n']`);
  });

  it("finds exactly the node it belongs to, for any JSON", () => {
    // Whole characters only: half of a surrogate pair can't be written in JSONPath.
    const { tree: anyJson } = fc.letrec((tie) => ({
      tree: fc.oneof(
        { maxDepth: 4 },
        fc.constantFrom(null, true, 0, "x"),
        tie("array"),
        tie("object"),
      ),
      array: fc.array(tie("tree"), { maxLength: 4 }),
      object: fc.dictionary(fc.string({ unit: "binary" }), tie("tree"), { maxKeys: 4 }),
    }));

    fc.assert(
      fc.property(anyJson, (data) => {
        const formatted = formatJson(JSON.stringify(data));
        if (!formatted.ok) throw new Error(formatted.error.message);
        const tree = build(formatted.value);
        const parsed = JSON.parse(formatted.value) as never;
        for (let node = 0; node < tree.types.length; node++) {
          const value: unknown = JSON.parse(valueText(tree, node));
          expect(query(parsed, jsonPath(tree, node))).toEqual([value]);
          // The path is code by design, so the test runs it.
          // eslint-disable-next-line @typescript-eslint/no-implied-eval
          const read = new Function("data", `return ${jsPath(tree, node)}`) as (
            d: never,
          ) => unknown;
          expect(read(parsed)).toEqual(value);
        }
      }),
    );
  });
});
