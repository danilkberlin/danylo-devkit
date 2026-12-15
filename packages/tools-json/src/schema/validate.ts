import { type AnySchema, MissingRefError } from "ajv";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

import { positionAt, type ToolError } from "@devkit/core";

import { minifyJson } from "../format/format";
import { jsonPath } from "../tree/path";
import { buildTree, decode, type JsonTree, keyOf, MAX_TREE_NODES, valueText } from "../tree/tree";
import { DRAFT } from "./generate";
import { highlight, quote, type Violation, violationsOf } from "./violations";

/** More violations than this are counted, but not listed. */
export const MAX_VIOLATIONS = 1000;

/** A problem that prevents a check, or a warning. */
export interface ValidationProblem
  extends ToolError, Partial<Pick<Violation, "path" | "start" | "end">> {
  /** The input that has the problem. */
  source: "data" | "schema";
}

export interface Validation {
  valid: boolean;
  /** In the order of the document, at most `MAX_VIOLATIONS`. */
  violations: Violation[];
  /** How many there are in total. */
  count: number;
}

/** A `Result` that also tells which input has a problem. */
export type ValidateResult =
  | { ok: true; value: Validation; warnings: ValidationProblem[] }
  | { ok: false; error: ValidationProblem };

/**
 * Checks JSON against a JSON Schema (Draft 2020-12). JSON that breaks the rules is a result.
 * It is an error if one of the texts is not JSON, or the schema itself is wrong.
 *
 * Ajv creates code from the schema, so a Content Security Policy has to allow `unsafe-eval`.
 */
export function validateJson(data: string, schema: string): ValidateResult {
  const rules = read(schema, "schema");
  if (!rules.ok) return rules;
  const document = read(data, "data");
  if (!document.ok) return document;

  const wrongDraft = checkDraft(rules.tree, rules.value);
  if (wrongDraft) return wrongDraft;

  const unknownFormats = new Set<string>();
  const ajv = createAjv(unknownFormats);
  let errors;
  try {
    const parsed = rules.value as AnySchema;
    if (ajv.validateSchema(parsed) !== true) return invalidSchema(rules.tree, ajv.errors ?? []);
    const validate = ajv.compile(parsed);
    errors = validate(document.value) ? [] : (validate.errors ?? []);
  } catch (error) {
    return unusableSchema(rules.tree, error);
  }

  const violations = violationsOf(document.tree, errors);
  return {
    ok: true,
    value: {
      valid: violations.length === 0,
      violations: violations.slice(0, MAX_VIOLATIONS),
      count: violations.length,
    },
    warnings: [
      ...rules.warnings,
      ...uncheckedParts(rules.tree, unknownFormats),
      ...document.warnings,
    ],
  };
}

type Input =
  | { ok: true; tree: JsonTree; value: unknown; warnings: ValidationProblem[] }
  | { ok: false; error: ValidationProblem };

function read(text: string, source: ValidationProblem["source"]): Input {
  const checked = minifyJson(text);
  if (!checked.ok) return { ok: false, error: { ...checked.error, source } };
  const tree = buildTree(text);
  if (!tree) {
    const error: ValidationProblem = {
      code: "too-many-values",
      message: `The JSON has more than ${MAX_TREE_NODES.toLocaleString("en")} values.`,
      hint: "Check a smaller part of it.",
      severity: "error",
      source,
    };
    return { ok: false, error };
  }
  const warnings = checked.warnings.map((warning) => ({
    ...warning,
    hint: "Only the last one is used.",
    source,
  }));
  return { ok: true, tree, value: JSON.parse(checked.value) as unknown, warnings };
}

function createAjv(unknownFormats: Set<string>): Ajv2020 {
  const ajv = new Ajv2020({
    allErrors: true,
    // Unknown keywords are allowed by the standard.
    strict: false,
    // Otherwise, every object seems to have properties such as `constructor`.
    ownProperties: true,
    logger: {
      log: () => undefined,
      error: () => undefined,
      // The only way to hear of formats that Ajv skips.
      warn: (message: unknown) => {
        const format = /^unknown format "(.*)" ignored/s.exec(String(message))?.[1];
        if (format !== undefined) unknownFormats.add(format);
      },
    },
  });
  addFormats(ajv);
  return ajv;
}

/** An error if the schema is not an object or a boolean, or is written for another draft. */
function checkDraft(tree: JsonTree, schema: unknown): ValidateResult | null {
  if (typeof schema === "boolean") return null;
  if (typeof schema !== "object" || schema === null || Array.isArray(schema)) {
    return schemaError(tree, 0, {
      code: "not-a-schema",
      message: "A JSON Schema is an object, or true or false.",
      hint: 'Start with {"type": "object"}, or generate a schema from JSON.',
    });
  }
  // A keyword of Ajv only, with which the check would return a promise.
  if ("$async" in schema) delete schema.$async;

  if (!("$schema" in schema)) return null;
  const { $schema } = schema;
  if (typeof $schema === "string" && $schema.replace(/#$/, "") === DRAFT) return null;
  const node = findNode(
    tree,
    (node) => tree.parents[node] === 0 && keyOf(tree, node) === "$schema",
  );
  return schemaError(tree, node, {
    code: "unsupported-draft",
    message: "Only schemas of Draft 2020-12 are supported.",
    hint: `Change “$schema” to ${DRAFT}, and check whether the schema uses keywords that changed, such as “items” with a list.`,
  });
}

/** The schema is valid JSON, but breaks the rules for schemas. */
function invalidSchema(tree: JsonTree, errors: Parameters<typeof violationsOf>[1]): ValidateResult {
  const [first] = violationsOf(tree, errors);
  if (!first) return schemaError(tree, 0, UNUSABLE);
  const { code: _, ...place } = first;
  return {
    ok: false,
    error: {
      ...place,
      code: "invalid-schema",
      hint: "Correct the schema first. The JSON was not checked.",
      source: "schema",
    },
  };
}

const UNUSABLE = {
  code: "unusable-schema",
  message: "The schema can’t be used.",
  hint: "Common causes are an “$id” or “$anchor” that exists twice, an empty “enum”, or “nullable” without “type”.",
};

/** What Ajv only finds when it uses the schema. Its messages are not shown. */
function unusableSchema(tree: JsonTree, error: unknown): ValidateResult {
  if (error instanceof MissingRefError) {
    const node = findNode(tree, (node) => {
      const key = keyOf(tree, node);
      const text = stringAt(tree, node);
      // Ajv puts the “$id” in front.
      return (key === "$ref" || key === "$dynamicRef") && !!text && error.missingRef.endsWith(text);
    });
    const ref = stringAt(tree, node) ?? error.missingRef;
    return schemaError(tree, node, {
      code: "unknown-ref",
      message: `The schema ${quote(ref)} was not found.`,
      hint: ref.startsWith("#")
        ? "Check the spelling, and that “$defs” has this name."
        : "Other files and addresses are not loaded. Copy that schema into “$defs”, with its “$id”.",
    });
  }
  const pattern = findNode(tree, (node) => hasInvalidPattern(tree, node));
  if (error instanceof SyntaxError && pattern > 0) {
    return schemaError(tree, pattern, {
      code: "invalid-pattern",
      message: "This is not a valid regular expression.",
      hint: "Patterns use the syntax of JavaScript with the flag u. For example, the hyphen in [\\w-.] needs a backslash.",
    });
  }
  if (error instanceof RangeError) {
    return schemaError(tree, 0, {
      code: "endless-schema",
      message: "The schema refers to itself without end, or is nested too deeply.",
      hint: "Check each “$ref” that leads back to the schema it is in.",
    });
  }
  return schemaError(tree, 0, UNUSABLE);
}

function hasInvalidPattern(tree: JsonTree, node: number): boolean {
  const key = keyOf(tree, node);
  if (key === null) return false;
  const parent = tree.parents[node] ?? 0;
  const pattern = keyOf(tree, parent) === "patternProperties" ? key : stringAt(tree, node);
  if (pattern === null || (pattern !== key && key !== "pattern")) return false;
  try {
    new RegExp(pattern, "u");
    return false;
  } catch {
    return true;
  }
}

/** Warnings about rules that have no effect. */
function uncheckedParts(tree: JsonTree, formats: Set<string>): ValidationProblem[] {
  const warnings: ValidationProblem[] = [];
  for (const format of formats) {
    const node = findNode(
      tree,
      (node) => keyOf(tree, node) === "format" && stringAt(tree, node) === format,
    );
    warnings.push({
      code: "unknown-format",
      message: `The format ${quote(format)} is not known, so it is not checked.`,
      severity: "warning",
      ...placeOf(tree, node),
    });
  }
  const proto = findNode(
    tree,
    (node) =>
      keyOf(tree, node) === "__proto__" && keyOf(tree, tree.parents[node] ?? 0) === "properties",
  );
  if (proto > 0) {
    warnings.push({
      code: "unchecked-property",
      message: "The rules for the property “__proto__” are not checked.",
      severity: "warning",
      ...placeOf(tree, proto),
    });
  }
  return warnings;
}

/** The first node that fits, or else the root. */
function findNode(tree: JsonTree, fits: (node: number) => boolean): number {
  for (let node = 1; node < tree.types.length; node++) if (fits(node)) return node;
  return 0;
}

function stringAt(tree: JsonTree, node: number): string | null {
  return tree.types[node] === "string" ? decode(valueText(tree, node)) : null;
}

function placeOf(tree: JsonTree, node: number) {
  const range = highlight(tree, node);
  return {
    path: jsonPath(tree, node),
    ...range,
    ...positionAt(tree.text, range.start),
    source: "schema" as const,
  };
}

function schemaError(
  tree: JsonTree,
  node: number,
  error: Pick<ToolError, "code" | "message" | "hint">,
): ValidateResult {
  return { ok: false, error: { ...error, severity: "error", ...placeOf(tree, node) } };
}
