import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { MAX_TREE_NODES } from "../tree/tree";
import { type InferOptions, inferTypes, type TypeModel, type ValueType } from "./infer";

function inferText(samples: string[], options?: InferOptions): TypeModel {
  const result = inferTypes(samples, options);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const infer = (samples: unknown[], options?: InferOptions) =>
  inferText(
    samples.map((sample) => JSON.stringify(sample)),
    options,
  );

/** Short text for a type, e.g. `(string | null)[]`. */
function typeText({ nullable, variants }: ValueType): string {
  const parts = variants.map((variant) => {
    if (variant.kind === "object") return variant.type.name;
    if (variant.kind !== "array") return variant.kind;
    const items = typeText(variant.items);
    return items.includes(" ") ? `(${items})[]` : `${items}[]`;
  });
  if (nullable) parts.push("null");
  return parts.join(" | ") || "unknown";
}

/** The model as text: the root, then each type with its properties. */
function show(model: TypeModel): string[] {
  const types = model.types.map(({ name, properties }) => {
    const fields = properties.map(
      (property) => `${property.name}${property.optional ? "?" : ""}: ${typeText(property.type)}`,
    );
    return `${name} { ${fields.join(", ")} }`;
  });
  return [typeText(model.root), ...types];
}

describe("values", () => {
  it.each([
    ['"a"', "string"],
    ["true", "boolean"],
    ["null", "null"],
    ["-12", "integer"],
    ["9007199254740993", "integer"],
    ["1.0", "number"],
    ["1e3", "number"],
    ["[]", "unknown[]"],
    ["[[1], []]", "integer[][]"],
    ["[null]", "null[]"],
    ['"2026-01-01"', "string"],
    ['"42"', "string"],
  ])("%s is %s", (text, expected) => {
    expect(show(inferText([text]))).toEqual([expected]);
  });

  it("makes a union of different types, in an order that doesn't depend on the sample", () => {
    expect(show(infer([[1, "a", null, true, [2]]]))).toEqual([
      "(string | integer | boolean | integer[] | null)[]",
    ]);
    expect(show(infer([[[2], true, null, "a", 1]]))).toEqual([
      "(string | integer | boolean | integer[] | null)[]",
    ]);
  });

  it("treats integers as numbers when there are fractions too", () => {
    expect(show(infer([[1, 2.5]]))).toEqual(["number[]"]);
  });
});

describe("objects", () => {
  it("merges the items of an array, with optional properties", () => {
    expect(show(infer([{ items: [{ id: 1 }, { id: 2, tag: "x" }] }]))).toEqual([
      "Root",
      "Root { items: Item[] }",
      "Item { id: integer, tag?: string }",
    ]);
  });

  it("tells optional and nullable apart", () => {
    const items = [
      { both: null, nullable: null, always: 1 },
      { both: 1, nullable: 1, always: 1, optional: 1 },
      { nullable: 1, always: 1 },
    ];
    expect(show(infer([{ items }]))[2]).toBe(
      "Item { both?: integer | null, nullable: integer | null, always: integer, optional?: integer }",
    );
  });

  it("makes optional and nullable properties both on request, but not others", () => {
    const list = [
      { a: 1, b: 1, c: null, d: [null] },
      { a: null, c: 1, d: [1] },
    ];
    const sample = {
      list,
      same: [
        { a: 1, b: null, c: 1, d: [1, null] },
        { c: null, d: [] },
      ],
    };
    expect(show(infer([sample], { nullAsMissing: true }))).toEqual([
      "Root",
      "Root { list: List[], same: Same[] }",
      "List { a?: integer | null, b?: integer | null, c?: integer | null, d: (integer | null)[] }",
      "Same { a?: integer | null, b?: null, c?: integer | null, d: (integer | null)[] }",
    ]);
    expect(
      infer([{ a: { x: null }, b: [{ x: null }, {}] }], { nullAsMissing: true }).types,
    ).toHaveLength(2);
  });

  it("finds optional properties in nested objects", () => {
    expect(show(infer([{ list: [{ a: { x: 1 } }, { a: { x: 1, y: 1 } }, {}] }]))).toEqual([
      "Root",
      "Root { list: List[] }",
      "List { a?: A }",
      "A { x: integer, y?: integer }",
    ]);
  });

  it("merges several samples", () => {
    expect(show(infer([{ a: 1, b: { c: 1 } }, { a: "x", b: { d: 1 } }, { a: null }]))).toEqual([
      "Root",
      "Root { a: string | integer | null, b?: B }",
      "B { c?: integer, d?: integer }",
    ]);
  });

  it("uses one type for objects with the same properties, in any order", () => {
    const model = infer([{ from: { x: 1, y: 2 }, to: { y: 1, x: 2 } }]);
    expect(show(model)).toEqual([
      "Root",
      "Root { from: From, to: From }",
      "From { x: integer, y: integer }",
    ]);
  });

  it("keeps types apart that differ only in what is optional or nullable", () => {
    const model = infer([{ a: [{ x: 1 }, {}], b: { x: 1 }, c: [{ x: 1 }, { x: null }] }]);
    expect(model.types).toHaveLength(4);
  });

  it("doesn't treat empty objects as the same thing", () => {
    expect(show(infer([{ meta: {}, tags: {} }]))).toEqual([
      "Root",
      "Root { meta: Meta, tags: Tags }",
      "Meta {  }",
      "Tags {  }",
    ]);
  });

  it("uses the last of duplicate keys and warns", () => {
    const result = inferTypes(["{}", '{"a":1,\n"a":"x"}']);
    if (!result.ok) throw new Error(result.error.message);
    expect(show(result.value)[1]).toBe("Root { a?: string }");
    expect(result.warnings).toMatchObject([
      { code: "duplicate-key", hint: "Only the last one is used.", line: 2, sample: 1 },
    ]);
  });

  it("handles keys that objects in JavaScript have anyway", () => {
    expect(show(inferText(['{"__proto__":1,"constructor":{"toString":1}}']))).toEqual([
      "Root",
      "Root { __proto__: integer, constructor: Constructor }",
      "Constructor { toString: integer }",
    ]);
  });
});

describe("names", () => {
  it("names types after their parent when names collide", () => {
    const model = infer([{ billing: { address: { a: 1 } }, shipping: { address: { b: 1 } } }]);
    expect(model.types.map(({ name }) => name)).toEqual([
      "Root",
      "Billing",
      "BillingAddress",
      "Shipping",
      "ShippingAddress",
    ]);
  });

  it("gives the name of the root to the root only", () => {
    expect(show(infer([{ order: { id: 1 } }], { rootName: "order" }))).toEqual([
      "Order",
      "Order { order: OrderOrder }",
      "OrderOrder { id: integer }",
    ]);
  });

  it.each([
    ["users", "User"],
    ["Root", "RootItem"],
    ["sales data", "SalesDataItem"],
  ])("names the items of a list called %s", (rootName, expected) => {
    const model = infer([[{ id: 1 }]], { rootName });
    expect(show(model)).toEqual([`${expected}[]`, `${expected} { id: integer }`]);
    expect(model.name).not.toBe(expected);
  });

  it("names an object next to other types at the root", () => {
    expect(show(infer([[{ a: 1 }], { b: 1 }, null]))).toEqual([
      "RootItem[] | RootObject | null",
      "RootItem { a: integer }",
      "RootObject { b: integer }",
    ]);
  });

  it("falls back to names for keys and roots without letters", () => {
    expect(show(infer([{ "@": { a: 1 } }], { rootName: "!" }))).toEqual([
      "Root",
      "Root { @: Type }",
      "Type { a: integer }",
    ]);
  });

  it("avoids reserved names", () => {
    const model = infer([{ date: { day: 1 } }], { reservedNames: ["Date"] });
    expect(model.types[1]?.name).toBe("RootDate");
    expect(infer([{}], { rootName: "date", reservedNames: ["Date"] }).name).toBe("DateType");
  });

  it("converts properties and keeps their keys", () => {
    const [type] = infer([{ "first-name": "A" }], { propertyNaming: "snake" }).types;
    expect(type?.properties).toMatchObject([{ key: "first-name", name: "first_name" }]);
  });
});

describe("problems", () => {
  it("reports the sample with invalid JSON, and where", () => {
    expect(inferTypes(["{}", "{\n  'a': 1}"])).toMatchObject({
      ok: false,
      error: { code: "single-quotes", sample: 1, line: 2, column: 3 },
    });
  });

  it("limits the number of values in all samples together", () => {
    const half = `[${"1,".repeat(MAX_TREE_NODES / 2)}1]`;
    expect(inferTypes([half]).ok).toBe(true);
    expect(inferTypes([half, half])).toMatchObject({
      ok: false,
      error: { code: "too-many-values", sample: 1 },
    });
  });

  it("knows nothing without samples", () => {
    expect(show(infer([]))).toEqual(["unknown"]);
  });

  it("copes with the deepest nesting", () => {
    const text = `${'{"a":'.repeat(999)}1${"}".repeat(999)}`;
    const names = inferText([text]).types.map(({ name }) => name);
    expect(new Set(names).size).toBe(999);
  });
});

/** Whether a value fits the type, as a check generated from the model would see it. */
function accepts({ nullable, variants }: ValueType, value: unknown): boolean {
  if (value === null) return nullable;
  return variants.some((variant) => {
    if (variant.kind === "array") {
      return Array.isArray(value) && value.every((item) => accepts(variant.items, item));
    }
    if (variant.kind === "object") {
      if (typeof value !== "object" || Array.isArray(value)) return false;
      const { properties } = variant.type;
      const keys = new Set(properties.map(({ key }) => key));
      return (
        Object.keys(value).every((key) => keys.has(key)) &&
        properties.every(({ key, optional, type }) =>
          Object.hasOwn(value, key)
            ? accepts(type, (value as Record<string, unknown>)[key])
            : optional,
        )
      );
    }
    if (variant.kind === "integer") return Number.isInteger(value);
    return typeof value === variant.kind;
  });
}

describe("any JSON", () => {
  // Few keys, so that objects have some in common.
  const key = fc.constantFrom("a", "b", "items", "item", "Item2", "a-b", "a_b", "1", "@", "root");
  const { json } = fc.letrec((tie) => ({
    json: fc.oneof(
      { maxDepth: 4 },
      fc.constantFrom(null, true, 1, 1.5, "x"),
      fc.array(tie("json"), { maxLength: 4 }),
      fc.dictionary(key, tie("json"), { maxKeys: 4 }),
    ),
  }));
  const samples = fc.array(json, { minLength: 1, maxLength: 3 });

  it("fits every sample", () => {
    fc.assert(
      fc.property(samples, (values) => {
        const { root } = infer(values);
        for (const value of values) expect(accepts(root, value)).toBe(true);
      }),
    );
  });

  it("has unique names, for types and for the properties of a type", () => {
    fc.assert(
      fc.property(samples, (values) => {
        const { types, name, root } = infer(values, { propertyNaming: "camel" });
        const isObject = typeText(root) === name;
        const names = types.map((type) => type.name);
        expect(new Set(names).size).toBe(names.length);
        expect(names.includes(name)).toBe(isObject);
        for (const { properties } of types) {
          expect(new Set(properties.map((property) => property.name)).size).toBe(properties.length);
        }
      }),
    );
  });

  it("gives the same result every time", () => {
    fc.assert(
      fc.property(samples, (values) => {
        expect(infer(values)).toEqual(infer(values));
      }),
    );
  });
});
