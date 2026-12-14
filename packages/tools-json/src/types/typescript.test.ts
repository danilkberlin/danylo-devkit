import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { compileErrors } from "./compile.fixture";
import { type InferOptions, inferTypes } from "./infer";
import { anySamples, SAMPLES } from "./samples.fixture";
import { emitTypeScript, TYPESCRIPT_RESERVED_NAMES, type TypeScriptOptions } from "./typescript";

function emit(samples: readonly unknown[], options?: TypeScriptOptions, infer?: InferOptions) {
  const result = inferTypes(
    samples.map((sample) => JSON.stringify(sample)),
    { reservedNames: TYPESCRIPT_RESERVED_NAMES, ...infer },
  );
  if (!result.ok) throw new Error(result.error.message);
  return emitTypeScript(result.value, options);
}

describe("emitTypeScript", () => {
  const order = [{ id: 1, items: [{ sku: "a", note: null }, { sku: "b" }], tags: ["a", 1, null] }];

  it("writes interfaces", () => {
    expect(emit(order, {}, { rootName: "order" })).toMatchInlineSnapshot(`
      "export interface Order {
        id: number;
        items: Item[];
        tags: (string | number | null)[];
      }

      export interface Item {
        sku: string;
        note?: null;
      }
      "
    `);
  });

  it("writes types, without exporting them", () => {
    expect(emit(order, { declaration: "type", exported: false })).toMatchInlineSnapshot(`
      "type Root = {
        id: number;
        items: Item[];
        tags: (string | number | null)[];
      };

      type Item = {
        sku: string;
        note?: null;
      };
      "
    `);
  });

  it("has a type for the whole sample when it isn't an object", () => {
    expect(emit([[{ id: 1 }]], {}, { rootName: "users" })).toMatchInlineSnapshot(`
      "export type Users = User[];

      export interface User {
        id: number;
      }
      "
    `);
    expect(emit([[]])).toBe("export type Root = unknown[];\n");
  });

  it("quotes keys only if they need it, and keeps them with a naming convention", () => {
    const sample = { "first-name": 1, last_name: 1, 'a"b': 1, "1": 1, größe: 1, class: 1 };
    expect(emit([sample], {}, { propertyNaming: "camel" })).toMatchInlineSnapshot(`
      "export interface Root {
        "1": number;
        "first-name": number;
        last_name: number;
        "a\\"b": number;
        größe: number;
        class: number;
      }
      "
    `);
  });

  it("allows any content in objects that were always empty", () => {
    expect(emit([{ meta: {} }])).toContain("interface Meta {\n  [key: string]: unknown;\n}");
  });
});

describe("compiled with tsc --strict", () => {
  /** The generated code, and the samples as values of the root type. */
  function withSamples(samples: readonly unknown[], options: TypeScriptOptions): string {
    const values = samples.map((sample, i) => {
      // In a literal, `__proto__` would set the prototype.
      const literal = JSON.stringify(sample).replaceAll('"__proto__":', '["__proto__"]:');
      return `export const sample${i}: Root = ${literal};`;
    });
    return [emit(samples, options), ...values].join("\n");
  }

  it.each<TypeScriptOptions>([{ declaration: "interface" }, { declaration: "type" }])(
    "accepts the samples, with $declaration",
    (options) => {
      const random = fc.sample(anySamples, { numRuns: 200, seed: 121 });
      const sources = [...SAMPLES, ...random].map((samples) => withSamples(samples, options));
      expect(compileErrors(sources)).toEqual([]);
    },
    60_000,
  );

  it("finds values that don't fit", () => {
    const code = emit([{ id: 1 }]);
    expect(compileErrors([`${code}export const a: Root = { id: "1" };`])).toHaveLength(1);
  });
});
