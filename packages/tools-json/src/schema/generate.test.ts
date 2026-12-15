import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { MAX_TREE_NODES } from "../tree/tree";
import { anySamples, SAMPLES } from "../types/samples.fixture";
import { generateJsonSchema, type JsonSchema, type JsonSchemaOptions } from "./generate";

function generateText(samples: string[], options?: JsonSchemaOptions): JsonSchema {
  const result = generateJsonSchema(samples, options);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/** The schema without `$schema`, which is always the same. */
function generate(samples: readonly unknown[], options?: JsonSchemaOptions): JsonSchema {
  const { $schema, ...schema } = generateText(
    samples.map((sample) => JSON.stringify(sample)),
    options,
  );
  expect($schema).toBe("https://json-schema.org/draft/2020-12/schema");
  return schema;
}

/** The errors of Ajv, an independent validator, for a value. */
function errors(schema: JsonSchema, value: unknown): unknown {
  const ajv = new Ajv2020({ strict: true, allowUnionTypes: true });
  addFormats(ajv);
  // As users get it: as text.
  const validate = ajv.compile(JSON.parse(JSON.stringify(schema)) as object);
  return validate(value) ? null : validate.errors;
}

describe("types", () => {
  it.each([
    ['"a"', { type: "string" }],
    ["true", { type: "boolean" }],
    ["null", { type: "null" }],
    ["9007199254740993", { type: "integer" }],
    ["1.0", { type: "number" }],
    ["[]", { type: "array" }],
    ["[[1], []]", { type: "array", items: { type: "array", items: { type: "integer" } } }],
    ["{}", { type: "object" }],
  ])("%s", (text, expected) => {
    expect(generateText([text])).toEqual({ $schema: expect.any(String) as string, ...expected });
  });

  it("writes several types into one schema", () => {
    expect(generate([[1.5, 2, "a", null, true, [2], { a: 1 }]])).toEqual({
      type: "array",
      items: {
        type: ["string", "number", "boolean", "array", "object", "null"],
        items: { type: "integer" },
        properties: { a: { type: "integer" } },
        required: ["a"],
      },
    });
  });

  it("starts with the title", () => {
    expect(Object.keys(generateText(["1"], { title: "Order" }))).toEqual([
      "$schema",
      "title",
      "type",
    ]);
  });
});

describe("objects", () => {
  it("requires the properties that every object has", () => {
    expect(generate([{ items: [{ id: 1, tag: null }, { id: 2 }] }])).toEqual({
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: { id: { type: "integer" }, tag: { type: "null" } },
            required: ["id"],
          },
        },
      },
      required: ["items"],
    });
  });

  it("merges several samples", () => {
    expect(generate([{ a: 1 }, { b: "x" }])).toEqual({
      type: "object",
      properties: { a: { type: "integer" }, b: { type: "string" } },
    });
  });

  it("forbids other properties on request, but not in objects that were always empty", () => {
    const schema = generate([{ a: {} }], { additionalProperties: false });
    expect(schema).toEqual({
      type: "object",
      properties: { a: { type: "object" } },
      required: ["a"],
      additionalProperties: false,
    });
    expect(errors(schema, { a: { x: 1 } })).toBeNull();
    expect(errors(schema, { a: {}, b: 1 })).toMatchObject([{ keyword: "additionalProperties" }]);
  });

  it("keeps the key __proto__", () => {
    expect(JSON.stringify(generateText(['{"__proto__":1}']))).toContain(
      '"properties":{"__proto__":{"type":"integer"}},"required":["__proto__"]',
    );
  });
});

describe("enums", () => {
  const list = (...values: unknown[]) => [values.map((status) => ({ status }))];
  const status = (samples: unknown[], options?: JsonSchemaOptions) => {
    const items = generate(samples, options).items;
    return items ? items.properties?.status : undefined;
  };

  it("finds strings that repeat", () => {
    expect(status(list("open", "paid", "open", "open", "paid"))).toEqual({
      type: "string",
      enum: ["open", "paid"],
    });
  });

  it("allows null when the samples have it", () => {
    const samples = list("open", "paid", null, "open", "open", "paid");
    expect(status(samples)).toEqual({ type: ["string", "null"], enum: ["open", "paid", null] });
    expect(errors(generate(samples), samples[0])).toBeNull();
  });

  it.each([
    ["too few strings", ["a", "b", "a", "b"]],
    ["only one value", ["a", "a", "a", "a", "a", "a"]],
    ["values that hardly repeat", ["a", "b", "c", "a", "b"]],
    ["too many values", [..."abcdefabcdef"]],
    ["other types too", ["a", "b", "a", "b", "a", 1]],
  ])("finds none with %s", (_, values) => {
    expect(status(list(...values))).not.toHaveProperty("enum");
  });

  it("can be configured and turned off", () => {
    const few = list("a", "b", "a", "b");
    expect(status(few, { enums: { minSamples: 4 } })).toHaveProperty("enum", ["a", "b"]);
    const many = list(..."abcdefabcdef");
    expect(status(many, { enums: { maxDistinct: 6 } })).toHaveProperty("enum", [..."abcdef"]);
    const enough = list("a", "b", "a", "b", "a");
    expect(status(enough, { enums: { maxDistinct: 1 } })).toEqual({ type: "string" });
    expect(status(enough, { enums: false })).toEqual({ type: "string" });
  });

  it("counts the strings of all samples", () => {
    const samples = ["a", "b", "a", "b", "a"].map((kind) => ({ kind }));
    expect(generate(samples).properties?.kind).toEqual({ type: "string", enum: ["a", "b"] });
  });
});

describe("formats", () => {
  it.each([
    ["date-time", ["2026-12-15T10:00:00Z", "2024-02-29T23:59:59.123+05:30"]],
    ["email", ["a@example.com", "first.last+tag@mail.example-site.org"]],
    ["uuid", ["123e4567-e89b-12d3-a456-426614174000", "00000000-0000-0000-0000-00000000000A"]],
    ["uri", ["https://example.com", "ftp://host:21/a%20b?q=1#x"]],
  ])("finds %s, and Ajv agrees", (format, strings) => {
    const schema = generate([strings]);
    expect(schema.items).toEqual({ type: "string", format });
    expect(errors(schema, strings)).toBeNull();
  });

  it.each([
    "",
    "2026-12-15",
    "2026-12-15T10:00:00",
    "2026-02-29T10:00:00Z",
    "2026-12-15T24:00:00Z",
    "a@localhost",
    "a..b@example.com",
    "@example.com",
    "123e4567e89b12d3a456426614174000",
    "note:text",
    "/path",
    "https://",
    "https://example.com/a b",
    "https://example.com/100%",
    `https://example.com/${"a".repeat(3000)}`,
  ])("finds none in %j", (text) => {
    expect(generate([text])).toEqual({ type: "string" });
  });

  it("needs every string to have it, and can be turned off", () => {
    expect(generate([["a@example.com", "unknown"]]).items).toEqual({ type: "string" });
    expect(generate(["a@example.com"], { formats: false })).toEqual({ type: "string" });
  });

  it("comes before an enum, and works next to other types", () => {
    const strings = ["a@example.com", "b@example.com"];
    const repeated = [...strings, ...strings, ...strings];
    expect(generate([repeated]).items).toEqual({ type: "string", format: "email" });
    expect(generate([[...repeated, 1, null]]).items).toEqual({
      type: ["string", "integer", "null"],
      format: "email",
    });
  });

  it("reads escaped strings", () => {
    expect(generateText(['"a\\u0040example.com"'])).toHaveProperty("format", "email");
  });
});

describe("tuples", () => {
  const points = [
    ["Berlin", 52.5],
    ["Kyiv", 50],
  ];

  it("gives each position its own type", () => {
    const schema = generate([points]);
    expect(schema.items).toEqual({
      type: "array",
      prefixItems: [{ type: "string" }, { type: "number" }],
      items: false,
      minItems: 2,
    });
    expect(errors(schema, points)).toBeNull();
    expect(errors(schema, [["Berlin"]])).toMatchObject([{ keyword: "minItems" }]);
    expect(errors(schema, [["Berlin", 1, 1]])).not.toBeNull();
  });

  it("merges tuples in tuples", () => {
    const tuple = (...prefixItems: JsonSchema[]): JsonSchema => ({
      type: "array",
      prefixItems,
      items: false,
      minItems: 2,
    });
    const sample = [
      ["a", ["k", 1]],
      ["b", ["l", 2]],
    ];
    expect(generate([sample]).items).toEqual(
      tuple({ type: "string" }, tuple({ type: "string" }, { type: "integer" })),
    );
  });

  it.each([
    ["one array only", [["a", 1]]],
    ["different lengths", [["a", 1], ["b", 2], ["c"]]],
    ["an empty array", [["a", 1], ["b", 2], []]],
    [
      "the same types everywhere",
      [
        [1, 2.5],
        [2.5, 1],
      ],
    ],
    [
      "mixed positions",
      [
        ["a", 1],
        [1, "a"],
      ],
    ],
    [
      "long arrays",
      [
        ["a", ...Array<number>(10).fill(1)],
        ["b", ...Array<number>(10).fill(1)],
      ],
    ],
  ])("finds none with %s", (_, sample) => {
    const { items } = generate([sample]);
    expect(items).not.toHaveProperty("prefixItems");
    expect(items).toHaveProperty("items.type");
  });

  it("can be turned off", () => {
    expect(generate([points], { tuples: false }).items).toEqual({
      type: "array",
      items: { type: ["string", "number"] },
    });
  });

  it("finds optional properties when it gives up on positions", () => {
    const sample = [[{ a: 1 }, 1], [{ a: 1 }, 1], [{ b: 1 }]];
    expect(generate([sample]).items).toEqual({
      type: "array",
      items: {
        type: ["integer", "object"],
        properties: { a: { type: "integer" }, b: { type: "integer" } },
      },
    });
  });
});

describe("problems", () => {
  it("reports the sample with invalid JSON, and where", () => {
    expect(generateJsonSchema(["{}", "{\n  'a': 1}"])).toMatchObject({
      ok: false,
      error: { code: "single-quotes", sample: 1, line: 2, column: 3 },
    });
  });

  it("limits the number of values", () => {
    expect(generateJsonSchema([`[${"1,".repeat(MAX_TREE_NODES)}1]`])).toMatchObject({
      ok: false,
      error: { code: "too-many-values" },
    });
  });

  it("uses the last of duplicate keys and warns", () => {
    expect(generateJsonSchema(['{"a":1,"a":"x"}'])).toMatchObject({
      ok: true,
      value: { properties: { a: { type: "string" } } },
      warnings: [{ code: "duplicate-key", sample: 0 }],
    });
  });

  it("accepts everything without samples", () => {
    expect(generate([])).toEqual({});
  });

  it("copes with the deepest nesting, also of arrays that could be tuples", () => {
    const depth = 999;
    const objects = generateText([`${'{"a":'.repeat(depth)}1${"}".repeat(depth)}`]);
    const arrays = generateText([`${'["a",'.repeat(depth)}1${"]".repeat(depth)}`]);
    for (const schema of [objects, arrays]) expect(JSON.stringify(schema)).toContain("integer");
  });
});

describe("any JSON", () => {
  const options: fc.Arbitrary<JsonSchemaOptions> = fc.record({
    enums: fc.constantFrom<JsonSchemaOptions["enums"][]>(undefined, false, {
      minSamples: 1,
      maxDistinct: 3,
    }),
    formats: fc.boolean(),
    tuples: fc.boolean(),
  });

  // Ajv ignores `__proto__` in `properties`, so it always counts as an additional property.
  const closed = (samples: readonly unknown[]): JsonSchemaOptions => ({
    additionalProperties: JSON.stringify(samples).includes("__proto__"),
  });

  it.each(SAMPLES.map((samples) => [samples]))("accepts %j", (samples) => {
    const schema = generate(samples, closed(samples));
    for (const sample of samples) expect(errors(schema, sample)).toBeNull();
  });

  it("accepts every sample, whatever the options", () => {
    fc.assert(
      fc.property(anySamples, options, (samples, chosen) => {
        const schema = generate(samples, { ...chosen, ...closed(samples) });
        for (const sample of samples) expect(errors(schema, sample)).toBeNull();
      }),
    );
  });

  it("accepts strings and tuples of any kind", () => {
    const text = fc.oneof(
      fc.constantFrom("open", "paid", ""),
      fc.emailAddress(),
      fc.webUrl({ withFragments: true, withQueryParameters: true }),
      fc.uuid(),
      fc.date({ noInvalidDate: true }).map((date) => date.toISOString()),
    );
    const row = fc.tuple(text, fc.integer(), fc.option(text));
    fc.assert(
      fc.property(
        fc.oneof(
          text.map((value) => [value]),
          fc.array(text),
          fc.array(row),
        ),
        (sample) => {
          expect(errors(generate([sample], { enums: { minSamples: 2 } }), sample)).toBeNull();
        },
      ),
    );
  });
});
