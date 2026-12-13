import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { MAX_DEPTH } from "../format/format";
import { MAX_TREE_NODES } from "../tree/tree";
import { type ArrayStrategy, type Change, diffJson, type DiffOptions, type JsonDiff } from "./diff";

function diffText(left: string, right: string, options?: DiffOptions): JsonDiff {
  const result = diffJson(left, right, options);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/** The changes as short text, e.g. `changed $.a: 1 -> 2`. */
function diff(left: unknown, right: unknown, options?: DiffOptions): string[] {
  const [a, b] = [JSON.stringify(left), JSON.stringify(right)];
  return diffText(a, b, options).changes.map((change) => describeChange(change, a, b));
}

function describeChange({ type, left, right }: Change, a: string, b: string): string {
  const before = left && a.slice(left.start, left.end);
  const after = right && b.slice(right.start, right.end);
  if (left && right) {
    const path = left.path === right.path ? left.path : `${left.path} -> ${right.path}`;
    return type === "moved" ? `moved ${path}` : `${type} ${path}: ${before} -> ${after}`;
  }
  return left ? `${type} ${left.path}: ${before}` : `${type} ${right?.path}: ${after}`;
}

const STRATEGIES: ArrayStrategy[] = ["index", "key", "lcs"];

describe("values and objects", () => {
  it("finds no changes between equal documents", () => {
    const value = { a: [1, { b: null }], c: "x" };
    expect(diffText(JSON.stringify(value), JSON.stringify(value, null, 4))).toEqual({
      changes: [],
      counts: { added: 0, removed: 0, changed: 0, "type-changed": 0, moved: 0 },
    });
  });

  it("ignores the order of keys", () => {
    expect(diff({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })).toEqual([]);
  });

  it("finds added, removed and changed properties", () => {
    expect(diff({ a: 1, b: 2, c: 3 }, { a: 1, c: 4, d: 5 })).toEqual([
      "removed $.b: 2",
      "changed $.c: 3 -> 4",
      "added $.d: 5",
    ]);
  });

  it("reports only the innermost change", () => {
    expect(diff({ a: { b: { c: 1, d: 2 } } }, { a: { b: { c: 1, d: 3 } } })).toEqual([
      "changed $.a.b.d: 2 -> 3",
    ]);
  });

  it("reports an added object once", () => {
    expect(diff({}, { a: { b: [1, 2] } })).toEqual(['added $.a: {"b":[1,2]}']);
  });

  it.each([
    [1, "1"],
    [null, 0],
    [null, false],
    [{}, []],
    [true, "true"],
    [[1], 1],
  ])("finds the new type from %j to %j", (left, right) => {
    expect(diff({ a: left }, { a: right })).toEqual([
      `type-changed $.a: ${JSON.stringify(left)} -> ${JSON.stringify(right)}`,
    ]);
  });

  it("treats true and false as the same type", () => {
    expect(diff([true], [false])).toEqual(["changed $[0]: true -> false"]);
  });

  it("compares the root", () => {
    expect(diff(1, 2)).toEqual(["changed $: 1 -> 2"]);
    expect(diff([], {})).toEqual(["type-changed $: [] -> {}"]);
  });

  it("compares numbers by value, without rounding", () => {
    expect(diffText("[1.0, 1e2]", "[1, 100]").changes).toEqual([]);
    expect(diffText("9007199254740992", "9007199254740993").counts.changed).toBe(1);
  });

  it("compares strings and keys without their escape sequences", () => {
    expect(diffText(String.raw`{"é": "a\/b"}`, '{"é": "a/b"}').changes).toEqual([]);
  });

  it("handles keys that objects inherit", () => {
    expect(diffText('{"__proto__": 1}', '{"constructor": 1}').counts).toMatchObject({
      added: 1,
      removed: 1,
    });
  });

  it("points to the key and the value in both texts", () => {
    const { changes } = diffText('{\n  "a": 1\n}', '{"x": 0, "a": 22}');
    expect(changes).toEqual([
      { type: "added", left: null, right: { path: "$.x", key: 1, start: 6, end: 7 }, gap: 1 },
      {
        type: "changed",
        left: { path: "$.a", key: 4, start: 9, end: 10 },
        right: { path: "$.a", key: 9, start: 14, end: 16 },
        gap: null,
      },
    ]);
  });
});

describe("gaps", () => {
  /** The text in which a value is missing, with a | where it would be. */
  const gaps = (left: string, right: string, options?: DiffOptions) =>
    diffText(left, right, options).changes.flatMap(({ type, gap }) => {
      if (gap === null) return [];
      const text = type === "added" ? left : right;
      return `${text.slice(0, gap)}|${text.slice(gap)}`;
    });

  it("are after the last child that both sides have", () => {
    expect(gaps('{"a": 1, "c": 3}', '{"a": 1, "b": 2, "c": 3}')).toEqual(['{"a": 1|, "c": 3}']);
    expect(gaps("[1, 2, 3]", "[1, 3]")).toEqual(["[1|, 3]"]);
    expect(gaps("[[1], 2]", "[[1]]")).toEqual(["[[1]|]"]);
  });

  it("are at the start of the parent without such a child", () => {
    expect(gaps('{"a": [1]}', '{"a": []}')).toEqual(['{"a": [|]}']);
    expect(gaps("[2]", "[1, 2]")).toEqual(["[|2]"]);
  });
});

describe("arrays by index", () => {
  const options: DiffOptions = { arrays: "index" };

  it("compares items at the same position", () => {
    expect(diff([1, 2, 3], [0, 1, 2, 3], options)).toEqual([
      "changed $[0]: 1 -> 0",
      "changed $[1]: 2 -> 1",
      "changed $[2]: 3 -> 2",
      "added $[3]: 3",
    ]);
  });

  it("finds removed items at the end", () => {
    expect(diff([1, 2, 3], [1], options)).toEqual(["removed $[1]: 2", "removed $[2]: 3"]);
  });

  it("compares nested arrays", () => {
    expect(
      diff(
        [[1, [2]], [3]],
        [
          [1, [4]],
          [3, 5],
        ],
        options,
      ),
    ).toEqual(["changed $[0][1][0]: 2 -> 4", "added $[1][1]: 5"]);
  });

  it("keeps the positions next to ignored items", () => {
    expect(diff([1, 2, 3], [9, 2, 4], { ...options, ignore: ["[0]"] })).toEqual([
      "changed $[2]: 3 -> 4",
    ]);
  });
});

describe("arrays by longest common subsequence", () => {
  it("finds an inserted item", () => {
    expect(diff([1, 2, 3], [0, 1, 2, 3])).toEqual(["added $[0]: 0"]);
  });

  it("finds a removed item", () => {
    expect(diff(["a", "b", "c"], ["a", "c"])).toEqual(['removed $[1]: "b"']);
  });

  it("compares an item that changed with what it was before", () => {
    expect(diff([{ a: 1, b: 1 }, 5], [0, { a: 1, b: 2 }, 5])).toEqual([
      "added $[0]: 0",
      "changed $[0].b -> $[1].b: 1 -> 2",
    ]);
    expect(diff([0, { a: 1, b: 1 }, 5], [0, { a: 1, b: 2 }, 5, 6])).toEqual([
      "changed $[1].b: 1 -> 2",
      "added $[3]: 6",
    ]);
  });

  it("shows both paths when an item is at another position", () => {
    expect(diff([1, { a: 1 }], [0, 1, { a: 2 }])).toEqual([
      "added $[0]: 0",
      "changed $[1].a -> $[2].a: 1 -> 2",
    ]);
  });

  it("works in nested arrays", () => {
    expect(diff([[1, 2], "x"], [[2], "x"])).toEqual(["removed $[0][0]: 1"]);
  });
});

describe("arrays by key", () => {
  const options: DiffOptions = { arrays: "key" };

  it("finds moved items", () => {
    const [a, b, c] = [{ id: 1 }, { id: 2 }, { id: 3 }];
    expect(diff([a, b, c], [c, a, b], options)).toEqual(["moved $[2] -> $[0]"]);
  });

  it("finds changes in moved items", () => {
    const left = [{ id: 1, n: "a" }, { id: 2 }, { id: 3 }];
    const right = [{ id: 2 }, { id: 3 }, { id: 1, n: "b" }];
    expect(diff(left, right, options)).toEqual([
      "moved $[0] -> $[2]",
      'changed $[0].n -> $[2].n: "a" -> "b"',
    ]);
  });

  it("doesn't call items moved that only made room", () => {
    expect(diff([{ id: 1 }, { id: 2 }], [{ id: 0 }, { id: 2 }], options)).toEqual([
      'added $[0]: {"id":0}',
      'removed $[0]: {"id":1}',
    ]);
  });

  it("uses another key", () => {
    const left = [{ name: "a", v: 1 }, { name: "b" }];
    const right = [{ name: "b" }, { name: "a", v: 2 }];
    expect(diff(left, right, { ...options, key: "name" })).toEqual([
      "moved $[1] -> $[0]",
      "changed $[0].v -> $[1].v: 1 -> 2",
    ]);
  });

  it("doesn't mix up numbers and text", () => {
    expect(diff([{ id: 1 }], [{ id: "1" }], options)).toEqual([
      'added $[0]: {"id":"1"}',
      'removed $[0]: {"id":1}',
    ]);
  });

  it("matches duplicate keys in order", () => {
    const left = [
      { id: 1, n: 1 },
      { id: 1, n: 2 },
    ];
    const right = [
      { id: 1, n: 1 },
      { id: 1, n: 3 },
    ];
    expect(diff(left, right, options)).toEqual(["changed $[1].n: 2 -> 3"]);
  });

  it("matches items without the key if they are equal", () => {
    expect(diff([{ id: 1 }, "x", "y"], [{ id: 1 }, "x", { id: 2 }], options)).toEqual([
      'added $[2]: {"id":2}',
      'removed $[2]: "y"',
    ]);
  });

  it("compares arrays without any key like lcs", () => {
    expect(diff([1, 2], [0, 1, 2], options)).toEqual(["added $[0]: 0"]);
  });

  it("finds moved items in nested arrays", () => {
    const left = { groups: [{ id: "g", users: [{ id: 1 }, { id: 2 }] }] };
    const right = { groups: [{ id: "g", users: [{ id: 2 }, { id: 1 }] }] };
    expect(diff(left, right, options)).toEqual([
      "moved $.groups[0].users[1] -> $.groups[0].users[0]",
    ]);
  });

  it("can use an ignored key", () => {
    const left = [{ id: 1, n: 1 }, { id: 2 }];
    const right = [{ id: 1, n: 2 }];
    expect(diff(left, right, { ...options, ignore: ["id"] })).toEqual([
      "changed $[0].n: 1 -> 2",
      'removed $[1]: {"id":2}',
    ]);
  });
});

describe("ignoreOrder", () => {
  it.each(STRATEGIES)("finds no changes in a shuffled array (%s)", (arrays) => {
    const left = { a: [{ id: 1, tags: ["x", "y"] }, { id: 2 }, { id: 3 }] };
    const right = { a: [{ id: 3 }, { id: 1, tags: ["y", "x"] }, { id: 2 }] };
    expect(diff(left, right, { arrays, ignoreOrder: true })).toEqual([]);
  });

  it("counts equal items", () => {
    expect(diff([1, 1, 2], [2, 1], { ignoreOrder: true })).toEqual(["removed $[1]: 1"]);
  });

  it("compares the items that are left", () => {
    expect(diff([{ a: 1 }, { b: 1 }], [{ b: 1 }, { a: 2 }], { ignoreOrder: true })).toEqual([
      "changed $[0].a -> $[1].a: 1 -> 2",
    ]);
  });
});

describe("ignore", () => {
  it.each(STRATEGIES)("leaves out matching paths (%s)", (arrays) => {
    const left = { items: [{ id: 1, at: 1 }, { id: 2 }], meta: { at: 1, n: 1 } };
    const right = {
      items: [
        { id: 1, at: 2 },
        { id: 2, at: 3 },
      ],
      meta: { n: 2 },
    };
    expect(diff(left, right, { arrays, ignore: ["at", " ", " $.x.* "] })).toEqual([
      "changed $.meta.n: 1 -> 2",
    ]);
  });

  it("reports invalid patterns", () => {
    expect(diffJson("1", "1", { ignore: ["a", "$.b["] })).toMatchObject({
      ok: false,
      error: {
        code: "invalid-ignore-path",
        source: "ignore",
        message: "“$.b[” is not a path that can be ignored.",
      },
    });
  });
});

describe("input problems", () => {
  it("tells which side is not valid", () => {
    expect(diffJson("{", "{}")).toMatchObject({ error: { source: "left", line: 1, column: 2 } });
    expect(diffJson("{}", "[1,]")).toMatchObject({
      error: { source: "right", code: "trailing-comma" },
    });
    expect(diffJson("{}", "")).toMatchObject({ error: { source: "right", code: "empty-input" } });
  });

  it("warns about duplicate keys and compares the last one", () => {
    expect(diffJson('{"a": 1, "a": 2}', '{"a": 2}')).toMatchObject({
      ok: true,
      value: { changes: [] },
      warnings: [{ code: "duplicate-key", source: "left", hint: "Only the last one is compared." }],
    });
  });

  it("limits the number of values", () => {
    const large = `[${"0,".repeat(MAX_TREE_NODES)}0]`;
    expect(diffJson("[]", large)).toMatchObject({
      error: { source: "right", code: "too-many-values" },
    });
  });

  it("compares the deepest nesting that is allowed", () => {
    const nested = (value: number) => "[".repeat(MAX_DEPTH) + value + "]".repeat(MAX_DEPTH);
    expect(diffText(nested(1), nested(2)).counts.changed).toBe(1);
  });
});

describe("properties", () => {
  const key = fc.constantFrom("id", "a", "b", "c");
  const { value: json } = fc.letrec<{ value: unknown }>((tie) => ({
    value: fc.oneof(
      { maxDepth: 4 },
      fc.constantFrom(0, 1, 2, "1", "", null, true),
      fc.array(tie("value"), { maxLength: 4 }),
      fc.dictionary(key, tie("value"), { maxKeys: 4, noNullPrototype: true }),
    ),
  }));

  /** JSON with sorted keys. */
  const normal = (value: unknown) =>
    JSON.stringify(value, (_, inner: unknown) =>
      inner !== null && typeof inner === "object" && !Array.isArray(inner)
        ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)))
        : inner,
    );

  it.each(STRATEGIES)(
    "finds changes only between different documents, every time (%s)",
    (arrays) => {
      fc.assert(
        fc.property(json, json, (left, right) => {
          const changes = diff(left, right, { arrays });
          expect(changes.length === 0).toBe(normal(left) === normal(right));
          expect(diff(left, right, { arrays })).toEqual(changes);
          expect(diff(left, left, { arrays })).toEqual([]);
        }),
      );
    },
  );

  it("finds all that is needed to turn the left document into the right one", () => {
    fc.assert(
      fc.property(json, json, (left, right) => {
        const [a, b] = [JSON.stringify(left), JSON.stringify(right)];
        const root: Record<string, unknown> = { $: JSON.parse(a) as unknown };
        // Backwards, so that items are removed from the end of an array.
        for (const change of diffText(a, b, { arrays: "index" }).changes.toReversed()) {
          const path = (change.left ?? change.right)?.path.match(/[^.[\]]+/g) ?? [];
          const name = path.pop() ?? "";
          const parent = path.reduce<Record<string, unknown>>(
            (node, segment) => node[segment] as Record<string, unknown>,
            root,
          );
          if (change.right)
            parent[name] = JSON.parse(b.slice(change.right.start, change.right.end));
          else if (Array.isArray(parent)) parent.length--;
          else Reflect.deleteProperty(parent, name);
        }
        expect(root.$).toEqual(right);
      }),
    );
  });
});
