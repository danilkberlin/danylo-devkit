import fc from "fast-check";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { compileErrors } from "./compile.fixture";
import { type InferOptions, inferTypes } from "./infer";
import { anySamples, SAMPLES } from "./samples.fixture";
import { TYPESCRIPT_RESERVED_NAMES } from "./typescript";
import { emitZod, type ZodOptions } from "./zod";

function emit(samples: readonly unknown[], options?: ZodOptions, infer?: InferOptions): string {
  const result = inferTypes(
    samples.map((sample) => JSON.stringify(sample)),
    { reservedNames: TYPESCRIPT_RESERVED_NAMES, ...infer },
  );
  if (!result.ok) throw new Error(result.error.message);
  return emitZod(result.value, options);
}

/** Runs the generated code and returns the schema of the whole sample. */
function rootSchema(samples: readonly unknown[]): z.ZodType {
  const code = emit(samples, { exported: false }).replace('import { z } from "zod";', "");
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  });
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const run = new Function("z", `${outputText}\nreturn RootSchema;`) as (
    zod: typeof z,
  ) => z.ZodType;
  return run(z);
}

describe("emitZod", () => {
  it("writes schemas, each after those it uses", () => {
    const sample = { from: { x: 1 }, via: { at: { x: 2 } }, items: [{ a: null }, { a: 1 }, {}] };
    expect(emit([sample], {}, { rootName: "route" })).toMatchInlineSnapshot(`
      "import { z } from "zod";

      export const FromSchema = z.object({
        x: z.number(),
      });
      export type From = z.infer<typeof FromSchema>;

      export const ViaSchema = z.object({
        at: FromSchema,
      });
      export type Via = z.infer<typeof ViaSchema>;

      export const ItemSchema = z.object({
        a: z.number().nullish(),
      });
      export type Item = z.infer<typeof ItemSchema>;

      export const RouteSchema = z.object({
        from: FromSchema,
        via: ViaSchema,
        items: z.array(ItemSchema),
      });
      export type Route = z.infer<typeof RouteSchema>;
      "
    `);
  });

  it("has a schema for the whole sample when it isn't an object", () => {
    expect(emit([[{ id: 1 }, "a"], null], { exported: false })).toMatchInlineSnapshot(`
      "import { z } from "zod";

      const RootItemSchema = z.object({
        id: z.number(),
      });
      type RootItem = z.infer<typeof RootItemSchema>;

      const RootSchema = z.array(z.union([z.string(), RootItemSchema])).nullable();
      type Root = z.infer<typeof RootSchema>;
      "
    `);
  });

  it("tells optional and nullable apart", () => {
    const code = emit([{ list: [{ a: 1, b: null, c: null }, { a: null, b: 1 }, { a: 1 }] }]);
    expect(code).toContain(
      "  a: z.number().nullable(),\n  b: z.number().nullish(),\n  c: z.null().optional(),\n",
    );
  });
});

describe("generated schemas", () => {
  it("compile with tsc --strict", () => {
    const random = fc.sample(anySamples, { numRuns: 50, seed: 121 });
    expect(compileErrors([...SAMPLES, ...random].map((samples) => emit(samples)))).toEqual([]);
  }, 60_000);

  it.each(SAMPLES.map((samples) => [JSON.stringify(samples), samples] as const))(
    "parse the samples %s",
    (_, samples) => {
      const schema = rootSchema(samples);
      for (const sample of samples) expect(schema.safeParse(sample).error).toBeUndefined();
    },
  );

  it("parse any samples", () => {
    fc.assert(
      fc.property(anySamples, (samples) => {
        const schema = rootSchema(samples);
        for (const sample of samples) expect(schema.safeParse(sample).error).toBeUndefined();
      }),
    );
  });

  it("reject other values", () => {
    const schema = rootSchema([{ id: 1, tags: ["a"] }]);
    expect(schema.safeParse({ id: "1", tags: ["a"] }).success).toBe(false);
    expect(schema.safeParse({ id: 1 }).success).toBe(false);
    expect(schema.safeParse({ id: 1, tags: [null] }).success).toBe(false);
  });
});
