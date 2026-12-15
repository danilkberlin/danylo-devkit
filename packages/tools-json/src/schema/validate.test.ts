import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { offsetAt } from "@devkit/core";

import { MAX_TREE_NODES } from "../tree/tree";
import { anySamples } from "../types/samples.fixture";
import { generateJsonSchema } from "./generate";
import { MAX_VIOLATIONS, validateJson, type Validation, type ValidationProblem } from "./validate";

const text = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

/** Both arguments are JSON text, or values to write as JSON. */
function check(data: unknown, schema: unknown): Validation & { warnings: ValidationProblem[] } {
  const result = validateJson(text(data), text(schema));
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return { ...result.value, warnings: result.warnings };
}

function problem(data: unknown, schema: unknown): ValidationProblem {
  const result = validateJson(text(data), text(schema));
  if (result.ok) throw new Error("Expected an error.");
  return result.error;
}

/** Code, path and highlighted text of each violation. */
function places(data: unknown, schema: unknown): string[][] {
  const json = text(data);
  return check(json, schema).violations.map(({ code, path, start, end }) => [
    code,
    path,
    json.slice(start, end),
  ]);
}

const message = (data: unknown, schema: unknown) =>
  check(data, schema).violations.map((violation) => violation.message);

describe("valid JSON", () => {
  it("has no violations", () => {
    expect(check({ a: 1 }, { type: "object", required: ["a"] })).toEqual({
      valid: true,
      violations: [],
      count: 0,
      warnings: [],
    });
  });

  it.each([[true], [{}]])("accepts everything with the schema %j", (schema) => {
    expect(check([1, { a: null }], schema).valid).toBe(true);
  });

  it("ignores a byte order mark in both texts", () => {
    expect(check("﻿1", '﻿{"type":"integer"}').valid).toBe(true);
  });

  it("follows references in the schema", () => {
    const schema = {
      $defs: { node: { properties: { next: { $ref: "#/$defs/node" }, id: { type: "integer" } } } },
      $ref: "#/$defs/node",
    };
    expect(check({ id: 1, next: { id: 2 } }, schema).valid).toBe(true);
    expect(places({ id: 1, next: { id: "2" } }, schema)).toEqual([["type", "$.next.id", '"2"']]);
  });

  it("accepts the samples of a generated schema", () => {
    fc.assert(
      fc.property(anySamples, (samples) => {
        const texts = samples.map((sample) => JSON.stringify(sample));
        const generated = generateJsonSchema(texts);
        if (!generated.ok) throw new Error(generated.error.message);
        for (const sample of texts) expect(check(sample, generated.value).violations).toEqual([]);
      }),
    );
  });
});

describe("places", () => {
  it("has the path, position and range of a value", () => {
    const data = '{\r\n  "users": [\r\n    { "age": 1 },\r\n    { "age": "x" }\r\n  ]\r\n}';
    const schema = {
      properties: { users: { items: { properties: { age: { type: "integer" } } } } },
    };
    expect(check(data, schema).violations).toEqual([
      {
        code: "type",
        message: "Expected a whole number, but found a string.",
        severity: "error",
        path: "$.users[1].age",
        line: 4,
        column: 14,
        start: data.indexOf('"x"'),
        end: data.indexOf('"x"') + 3,
      },
    ]);
  });

  it("highlights only the key or the bracket of objects and arrays", () => {
    const schema = { required: ["id"], properties: { a: { minItems: 1 } } };
    expect(places('{ "a" : [] }', schema)).toEqual([
      ["required", "$", "{"],
      ["min-items", "$.a", '"a"'],
    ]);
  });

  it("points to properties that are not allowed", () => {
    expect(
      places({ a: 1, "b c": 2 }, { properties: { a: {} }, additionalProperties: false }),
    ).toEqual([["additional-properties", "$['b c']", '"b c"']]);
    expect(places({ a: 1 }, { unevaluatedProperties: false })).toEqual([
      ["unevaluated-properties", "$.a", '"a"'],
    ]);
    expect(places({ abc: 1 }, { propertyNames: { maxLength: 1 } })).toEqual([
      ["max-length", "$.abc", '"abc"'],
      ["property-names", "$.abc", '"abc"'],
    ]);
  });

  it("points to the second of two equal items", () => {
    expect(places("[1, 2, 1.0]", { uniqueItems: true })).toEqual([["unique-items", "$[2]", "1.0"]]);
  });

  it("finds keys with special characters", () => {
    const keys = ["a/b", "~1", "~0", "", "ü", 'q"\\', "%25", "0"];
    for (const key of keys) {
      const schema = { properties: { [key]: { type: "null" } } };
      expect(places({ x: 0, [key]: 7 }, schema), key).toEqual([["type", expect.any(String), "7"]]);
    }
  });

  it("uses the last of duplicate keys, and warns", () => {
    const result = check('{"a":"x","a":1}', { properties: { a: { type: "string" } } });
    expect(result.violations).toMatchObject([{ start: 13, end: 14 }]);
    expect(result.warnings).toMatchObject([
      { code: "duplicate-key", source: "data", hint: "Only the last one is used." },
    ]);
  });

  it("sorts by position, and lists the same problem only once", () => {
    const schema = {
      allOf: [{ properties: { b: { type: "null" } } }, { properties: { b: { type: "null" } } }],
      properties: { a: { type: "null" } },
    };
    expect(places({ a: 1, b: 2 }, schema)).toEqual([
      ["type", "$.a", "1"],
      ["type", "$.b", "2"],
    ]);
  });

  it("gives every violation a position that fits its range", () => {
    fc.assert(
      fc.property(anySamples, anySamples, (samples, others) => {
        const generated = generateJsonSchema(
          samples.map((sample) => JSON.stringify(sample)),
          { additionalProperties: false },
        );
        if (!generated.ok) throw new Error(generated.error.message);
        const data = JSON.stringify(others, null, 2);
        for (const { line = 0, column = 0, start, end } of check(data, generated.value)
          .violations) {
          expect(offsetAt(data, { line, column })).toBe(start);
          expect(end).toBeGreaterThan(start);
        }
      }),
    );
  });
});

describe("messages", () => {
  it.each([
    [1.5, { type: "integer" }, "Expected a whole number, but found a number with decimals."],
    [
      true,
      { type: ["string", "number", "null"] },
      "Expected a string, a number or null, but found a boolean.",
    ],
    [{}, { required: ["id"] }, "The property “id” is missing."],
    [
      { a: 1 },
      { dependentRequired: { a: ["b"] } },
      "The property “b” is missing. It is required when there is “a”.",
    ],
    [{ a: 1 }, { additionalProperties: false }, "This property is not allowed."],
    [1, false, "No value is allowed here."],
    ['"c"', { enum: ["a", 1, null] }, 'Expected one of these values: "a", 1, null.'],
    [
      0,
      { enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
      "Expected one of these values: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 2 more.",
    ],
    [1, { const: { a: 1 } }, 'Expected {"a":1}.'],
    [1, { minimum: 2 }, "The number must be 2 or more."],
    [3, { maximum: 2 }, "The number must be 2 or less."],
    [2, { exclusiveMinimum: 2 }, "The number must be more than 2."],
    [2, { exclusiveMaximum: 2 }, "The number must be less than 2."],
    [3, { multipleOf: 2 }, "The number must be a multiple of 2."],
    ['""', { minLength: 1 }, "The text must have at least 1 character."],
    ['"abc"', { maxLength: 2 }, "The text must have at most 2 characters."],
    ['"abc"', { pattern: "^\\d+$" }, "The text doesn’t match the pattern “^\\d+$”."],
    ['"abc"', { format: "email" }, "The value doesn’t have the format “email”."],
    [[], { minItems: 1 }, "The array must have at least 1 item."],
    [[1, 2], { maxItems: 1 }, "The array must have at most 1 item."],
    [[1, 2], { prefixItems: [{}], items: false }, "The array must have at most 1 item."],
    [[1], { unevaluatedItems: false }, "The array must have at most 0 items."],
    [[1, 1], { uniqueItems: true }, "This item is in the array more than once."],
    [
      [],
      { contains: { const: 1 } },
      "The number of items that match the schema in “contains” must be at least 1.",
    ],
    [
      [1, 1],
      { contains: { const: 1 }, maxContains: 1 },
      "The number of items that match the schema in “contains” must be 1 to 1.",
    ],
    [{}, { minProperties: 1 }, "The object must have at least 1 property."],
    [{ a: 1, b: 1, c: 1 }, { maxProperties: 2 }, "The object must have at most 2 properties."],
    [1, { oneOf: [{}, {}] }, "The value matches more than one of the schemas in “oneOf”."],
    [1, { not: {} }, "The value matches the schema in “not”."],
  ])("%j with %j", (data, schema, expected) => {
    expect(message(data, schema)).toEqual([expected]);
  });

  it("tells why no alternative matches", () => {
    const alternatives = [{ type: "string" }, { type: "null" }];
    const reasons = [
      "Expected a string, but found a number.",
      "Expected null, but found a number.",
    ];
    expect(message(1, { anyOf: alternatives })).toEqual([
      ...reasons,
      "The value matches none of the schemas in “anyOf”.",
    ]);
    expect(message(1, { oneOf: alternatives })).toEqual([
      ...reasons,
      "The value matches none of the schemas in “oneOf”.",
    ]);
    expect(message(1, { if: {}, then: { type: "null" } })).toEqual([
      "Expected null, but found a number.",
      "The value doesn’t match the schema in “then”.",
    ]);
  });

  it("shortens long values of the schema", () => {
    expect(message(1, { const: "x".repeat(500) })).toEqual([`Expected "${"x".repeat(39)}….`]);
  });
});

describe("rules", () => {
  it("doesn’t find properties that every JavaScript object has", () => {
    const schema = { required: ["constructor"], properties: { toString: { type: "null" } } };
    expect(message({}, schema)).toEqual(["The property “constructor” is missing."]);
  });

  it("warns about formats that are not known", () => {
    const schema = '{"properties":{"format":{"format":"idn-email"}}}';
    expect(check({ format: "x" }, schema)).toMatchObject({
      valid: true,
      warnings: [
        { code: "unknown-format", source: "schema", path: "$.properties.format.format", start: 34 },
      ],
    });
  });

  it("warns that rules for __proto__ are not checked", () => {
    const schema = '{"properties":{"__proto__":{"type":"null"}}}';
    expect(check('{"__proto__":1}', schema)).toMatchObject({
      valid: true,
      warnings: [{ code: "unchecked-property", source: "schema", path: "$.properties.__proto__" }],
    });
  });

  it("allows unknown keywords, also the one that makes Ajv asynchronous", () => {
    expect(check(1, { $async: true, "x-note": 1, type: "string" }).count).toBe(1);
  });
});

describe("a wrong schema is an error of its own", () => {
  it("reports a keyword with a wrong value", () => {
    const schema = '{\n  "properties": {"a": {"type": "strin"}}\n}';
    expect(problem({ a: 1 }, schema)).toEqual({
      code: "invalid-schema",
      message:
        'Expected one of these values: "array", "boolean", "integer", "null", "number", "object", "string".',
      hint: "Correct the schema first. The JSON was not checked.",
      severity: "error",
      source: "schema",
      path: "$.properties.a.type",
      line: 2,
      column: 32,
      start: schema.indexOf('"strin"'),
      end: schema.indexOf('"strin"') + 7,
    });
  });

  it.each([
    ["not-a-schema", "$", [1]],
    ["not-a-schema", "$", null],
    ["invalid-schema", "$.minLength", { minLength: -1 }],
    ["unsupported-draft", "$['$schema']", { $schema: "http://json-schema.org/draft-07/schema#" }],
    ["unsupported-draft", "$['$schema']", { $schema: 1 }],
    ["unknown-ref", "$.items['$ref']", { items: { $ref: "#/$defs/x" } }],
    ["unknown-ref", "$['$ref']", { $id: "https://example.com/a", $ref: "b.json" }],
    ["invalid-pattern", "$.items.pattern", { pattern: "a", items: { pattern: "[" } }],
    ["invalid-pattern", "$.patternProperties['(']", { patternProperties: { a: true, "(": true } }],
    ["endless-schema", "$", { $ref: "#" }],
    ["unusable-schema", "$", { enum: [] }],
    ["unusable-schema", "$", { nullable: true }],
    ["unusable-schema", "$", { $defs: { a: { $anchor: "x" }, b: { $anchor: "x" } } }],
  ])("%s at %s", (code, path, schema) => {
    expect(problem(1, schema)).toMatchObject({ code, path, source: "schema", severity: "error" });
  });

  it("accepts the name of the draft with an empty fragment", () => {
    const $schema = "https://json-schema.org/draft/2020-12/schema#";
    expect(check(1, { $schema }).valid).toBe(true);
  });

  it("explains that other files are not loaded", () => {
    expect(problem(1, { $ref: "https://example.com/a.json" }).hint).toContain("not loaded");
    expect(problem(1, { $ref: "#/$defs/a" }).hint).toContain("spelling");
  });
});

describe("texts that are not JSON", () => {
  it("tells which one it is", () => {
    expect(problem("{", "{}")).toMatchObject({ source: "data", line: 1 });
    expect(problem("1", "{,}")).toMatchObject({ source: "schema", line: 1, column: 2 });
    expect(problem("", "{}")).toMatchObject({ source: "data", code: "empty-input" });
  });
});

describe("limits", () => {
  it("counts all violations, but lists only the first", () => {
    const data = `[${"1,\n".repeat(MAX_VIOLATIONS + 4)}1]`;
    const result = check(data, { items: { type: "null" } });
    expect(result.count).toBe(MAX_VIOLATIONS + 5);
    expect(result.violations).toHaveLength(MAX_VIOLATIONS);
    expect(result.violations.at(-1)).toMatchObject({ path: "$[999]", line: 1000, column: 1 });
  });

  it("rejects JSON with too many values", () => {
    const data = `[${"1,".repeat(MAX_TREE_NODES)}1]`;
    expect(problem(data, {})).toMatchObject({ code: "too-many-values", source: "data" });
  });

  it("handles a schema that is nested as deeply as JSON can be", () => {
    const schema = '{"items":'.repeat(999) + "{}" + "}".repeat(999);
    const result = validateJson("[]", schema);
    expect(result.ok || result.error.code === "endless-schema").toBe(true);
  });
});
