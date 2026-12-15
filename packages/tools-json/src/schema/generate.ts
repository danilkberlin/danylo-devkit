import {
  itemsOf,
  mergeSamples,
  type ObjectShape,
  primitivesOf,
  type SampleProblem,
  type Shape,
  type TupleShape,
} from "../types/shape";
import { detectFormat } from "./formats";

export const DRAFT = "https://json-schema.org/draft/2020-12/schema";

type SchemaType = "string" | "integer" | "number" | "boolean" | "array" | "object" | "null";

/** The keywords that `generateJsonSchema` writes. */
export interface JsonSchema {
  $schema?: string;
  title?: string;
  type?: SchemaType | SchemaType[];
  format?: string;
  enum?: (string | null)[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: false;
  prefixItems?: JsonSchema[];
  items?: JsonSchema | false;
  minItems?: number;
}

export interface EnumOptions {
  /** How many strings a place needs before they can be an enum, 5 by default. */
  minSamples?: number;
  /** How many different strings an enum can have, 5 by default. */
  maxDistinct?: number;
}

export interface JsonSchemaOptions {
  title?: string;
  /** When strings that repeat become an `enum`. `false` turns it off. */
  enums?: EnumOptions | false;
  /** Whether to recognize formats of strings, `true` by default. */
  formats?: boolean;
  /** Whether to recognize arrays with a fixed type for each position, `true` by default. */
  tuples?: boolean;
  /** Whether objects can have properties that the samples lack, `true` by default. */
  additionalProperties?: boolean;
}

/** A `Result` that also tells which sample has a problem. */
export type GenerateSchemaResult =
  { ok: true; value: JsonSchema; warnings: SampleProblem[] } | { ok: false; error: SampleProblem };

/** Writes a JSON Schema (Draft 2020-12) that accepts all JSON samples. */
export function generateJsonSchema(
  samples: readonly string[],
  options: JsonSchemaOptions = {},
): GenerateSchemaResult {
  const merged = mergeSamples(samples, { details: true });
  if (!merged.ok) return merged;
  const { title } = options;
  return {
    ok: true,
    value: { $schema: DRAFT, ...(title && { title }), ...schemaOf(merged.value, options) },
    warnings: merged.warnings,
  };
}

/**
 * The keywords for arrays, objects and formats have no effect on other types, so a union
 * needs no `anyOf`.
 */
function schemaOf(shape: Shape, options: JsonSchemaOptions): JsonSchema {
  const types: SchemaType[] = primitivesOf(shape);
  const tuple = options.tuples !== false && isTuple(shape.tuple) ? shape.tuple : null;
  const items = tuple ? null : itemsOf(shape);
  if (tuple ?? items) types.push("array");
  if (shape.object) types.push("object");
  // An enum applies to every type, so it has to be the only one.
  const onlyStrings = types.length === 1 && types[0] === "string";
  if (shape.nullable) types.push("null");

  const [first] = types;
  // Nothing is known, such as about the items of `[]`.
  if (first === undefined) return {};
  const schema: JsonSchema = { type: types.length > 1 ? types : first };

  const format = options.formats === false ? undefined : detectFormat(shape.strings);
  if (format) schema.format = format;
  else if (onlyStrings && options.enums !== false) {
    const values = enumValues(shape.strings, options.enums);
    if (values) schema.enum = shape.nullable ? [...values, null] : values;
  }

  if (shape.object) Object.assign(schema, objectKeywords(shape.object, options));
  if (tuple) {
    schema.prefixItems = tuple.positions.map((position) => schemaOf(position, options));
    schema.items = false;
    schema.minItems = tuple.positions.length;
  } else if (items) {
    const item = schemaOf(items, options);
    if (Object.keys(item).length > 0) schema.items = item;
  }
  return schema;
}

function objectKeywords({ count, properties }: ObjectShape, options: JsonSchemaOptions) {
  // Objects that were always empty say nothing about what they can contain.
  if (properties.size === 0) return {};
  const keywords: JsonSchema = {
    // Unlike an assignment, this also works for the key `__proto__`.
    properties: Object.fromEntries(
      [...properties].map(([key, { shape }]) => [key, schemaOf(shape, options)]),
    ),
  };
  const required = [...properties].filter(([, property]) => property.count === count);
  if (required.length > 0) keywords.required = required.map(([key]) => key);
  if (options.additionalProperties === false) keywords.additionalProperties = false;
  return keywords;
}

/** The different strings, if there are few enough and they repeat. */
function enumValues(
  strings: readonly string[],
  { minSamples = 5, maxDistinct = 5 }: EnumOptions = {},
): string[] | null {
  if (strings.length < minSamples) return null;
  const distinct = new Set<string>();
  for (const text of strings) {
    distinct.add(text);
    if (distinct.size > maxDistinct) return null;
  }
  // One value can be a coincidence, and so can values that hardly repeat.
  return distinct.size > 1 && distinct.size * 2 <= strings.length ? [...distinct] : null;
}

/** Several arrays of the same length, with different types at different positions. */
function isTuple(tuple: TupleShape | null): tuple is TupleShape {
  if (!tuple || tuple.count < 2) return false;
  const kinds = tuple.positions.map(({ primitives, items, tuple: nested, object }) =>
    [
      primitives.has("string") && "string",
      primitives.has("boolean") && "boolean",
      // `[1, 2.5]` is a list of numbers.
      (primitives.has("integer") || primitives.has("number")) && "number",
      (items ?? nested) && "array",
      object && "object",
    ]
      .filter(Boolean)
      .join(),
  );
  // Positions that were always `null` don't tell.
  return new Set(kinds.filter(Boolean)).size > 1;
}
