import type { ErrorObject } from "ajv";

import { type Position, positionAt, type ToolError } from "@devkit/core";

import { jsonPath } from "../tree/path";
import { childNodes, isContainer, type JsonTree, keyOf, type NodeType } from "../tree/tree";

/** A place in a document that breaks a rule of its schema. */
export interface Violation extends ToolError {
  /** JSONPath of the value, or of the property that shouldn't be there. */
  path: string;
  /** The range to highlight. Of an object or array, it is only the key or the opening bracket. */
  start: number;
  end: number;
}

/** Longest text from a document or schema that a message repeats. */
const MAX_QUOTE = 40;

const TYPE_NAMES: Record<string, string> = {
  string: "a string",
  number: "a number",
  integer: "a whole number",
  boolean: "true or false",
  array: "an array",
  object: "an object",
  null: "null",
};

/** The errors of Ajv with their places in the text, in the order of the text and without repeats. */
export function violationsOf(tree: JsonTree, errors: readonly ErrorObject[]): Violation[] {
  const nodes = new NodeFinder(tree);
  const located = errors.map((error) => {
    const { node, isKey } = nodes.find(error);
    return { error, node, ...highlight(tree, node, isKey) };
  });
  // Stable, so the reasons why an `anyOf` doesn't match stay in front of it.
  located.sort((a, b) => a.start - b.start);

  const positions = new PositionReader(tree.text);
  const violations: Violation[] = [];
  let seen = new Set<string>();
  let previous = -1;
  for (const { error, node, start, end } of located) {
    if (start !== previous) seen = new Set();
    previous = start;
    const message = messageFor(error, tree.types[node] ?? "null");
    if (seen.has(message)) continue;
    seen.add(message);
    violations.push({
      code: codeOf(error.keyword),
      message,
      severity: "error",
      path: jsonPath(tree, node),
      start,
      end,
      ...positions.at(start),
    });
  }
  return violations;
}

/** The part of the text that stands for a node, or for its key. */
export function highlight(
  tree: JsonTree,
  node: number,
  isKey = isContainer(tree, node),
): { start: number; end: number } {
  const start = tree.starts[node] ?? 0;
  if (!isKey) return { start, end: tree.ends[node] ?? start };
  const key = tree.keys[node] ?? -1;
  if (key === -1) return { start, end: start + 1 };
  // Only whitespace and the colon are between a key and its value.
  return { start: key, end: key + tree.text.slice(key, start).lastIndexOf('"') + 1 };
}

/** `minLength` → `min-length`, `false schema` → `false-schema`. */
function codeOf(keyword: string): string {
  return keyword.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).replace(" ", "-");
}

/** Finds the nodes that errors are about. Remembers the children of nodes that it passed. */
class NodeFinder {
  private readonly children = new Map<number, Map<string, number>>();

  constructor(private readonly tree: JsonTree) {}

  find({ instancePath, params, propertyName }: ErrorObject): { node: number; isKey?: true } {
    let node = 0;
    for (const segment of instancePath.split("/").slice(1)) {
      node = this.child(node, segment.replaceAll("~1", "/").replaceAll("~0", "~")) ?? node;
    }
    // Ajv only names the object or array, but one of its children is the problem.
    const { additionalProperty, unevaluatedProperty, propertyName: badName, i, j } = params;
    const name: unknown = propertyName ?? additionalProperty ?? unevaluatedProperty ?? badName;
    if (typeof name === "string") {
      const property = this.child(node, name);
      if (property !== undefined) return { node: property, isKey: true };
    }
    // Two equal items: the second one is too many.
    if (typeof i === "number" && typeof j === "number") {
      node = this.child(node, String(Math.max(i, j))) ?? node;
    }
    return { node };
  }

  private child(node: number, name: string): number | undefined {
    let children = this.children.get(node);
    if (!children) {
      const { tree } = this;
      // Of duplicate keys, the last one counts, as in `JSON.parse`.
      children = new Map(
        childNodes(tree, node).map((child) => [
          keyOf(tree, child) ?? String(tree.indexes[child]),
          child,
        ]),
      );
      this.children.set(node, children);
    }
    return children.get(name);
  }
}

/** Line and column of ascending offsets, without reading the text from its start each time. */
class PositionReader {
  private line = 1;
  private lineStart = 0;

  constructor(private readonly text: string) {}

  at(offset: number): Position {
    const { line, column } = positionAt(
      this.text.slice(this.lineStart, offset),
      offset - this.lineStart,
    );
    this.line += line - 1;
    this.lineStart = offset - column + 1;
    return { line: this.line, column };
  }
}

/** Ajv's own messages don't say which property is too many, or which values are allowed. */
function messageFor({ keyword, params, message }: ErrorObject, actual: NodeType): string {
  const limit = Number(params.limit);
  switch (keyword) {
    case "type":
      return wrongType([params.type as string | string[]].flat(), actual);
    case "required":
      return `The property ${quote(params.missingProperty)} is missing.`;
    case "dependentRequired":
    case "dependencies":
      return `The property ${quote(params.missingProperty)} is missing. It is required when there is ${quote(params.property)}.`;
    case "additionalProperties":
    case "unevaluatedProperties":
      return "This property is not allowed.";
    case "propertyNames":
      return "The name of this property is not allowed.";
    case "false schema":
      return "No value is allowed here.";
    case "enum":
      return `Expected one of these values: ${list(params.allowedValues as unknown[])}.`;
    case "const":
      return `Expected ${show(params.allowedValue)}.`;
    case "minimum":
      return `The number must be ${limit} or more.`;
    case "maximum":
      return `The number must be ${limit} or less.`;
    case "exclusiveMinimum":
      return `The number must be more than ${limit}.`;
    case "exclusiveMaximum":
      return `The number must be less than ${limit}.`;
    case "multipleOf":
      return `The number must be a multiple of ${Number(params.multipleOf)}.`;
    case "minLength":
      return `The text must have at least ${count(limit, "character")}.`;
    case "maxLength":
      return `The text must have at most ${count(limit, "character")}.`;
    case "pattern":
      return `The text doesn’t match the pattern ${quote(params.pattern)}.`;
    case "format":
      return `The value doesn’t have the format ${quote(params.format)}.`;
    case "minItems":
      return `The array must have at least ${count(limit, "item")}.`;
    case "maxItems":
    case "items":
    case "unevaluatedItems":
      return `The array must have at most ${count(limit, "item")}.`;
    case "uniqueItems":
      return "This item is in the array more than once.";
    case "contains":
      return contains(Number(params.minContains), params.maxContains as number | undefined);
    case "minProperties":
      return `The object must have at least ${count(limit, "property", "properties")}.`;
    case "maxProperties":
      return `The object must have at most ${count(limit, "property", "properties")}.`;
    case "anyOf":
      return "The value matches none of the schemas in “anyOf”.";
    case "oneOf":
      return params.passingSchemas
        ? "The value matches more than one of the schemas in “oneOf”."
        : "The value matches none of the schemas in “oneOf”.";
    case "not":
      return "The value matches the schema in “not”.";
    case "if":
      return `The value doesn’t match the schema in ${quote(params.failingKeyword)}.`;
    default:
      return `The value ${message ?? "is not valid"}.`;
  }
}

function wrongType(expected: string[], actual: NodeType): string {
  const names = expected.map((type) => TYPE_NAMES[type] ?? type);
  const last = names.pop() ?? "";
  const found =
    actual === "number" && expected.includes("integer")
      ? "a number with decimals"
      : actual === "boolean"
        ? "a boolean"
        : TYPE_NAMES[actual];
  return `Expected ${names.length > 0 ? `${names.join(", ")} or ${last}` : last}, but found ${found}.`;
}

function contains(min: number, max: number | undefined): string {
  const range = max === undefined ? `at least ${min}` : `${min} to ${max}`;
  return `The number of items that match the schema in “contains” must be ${range}.`;
}

function count(number: number, singular: string, plural = `${singular}s`): string {
  return `${number} ${number === 1 ? singular : plural}`;
}

/** The first values, as JSON. */
function list(values: readonly unknown[]): string {
  const shown = values.slice(0, 10).map(show).join(", ");
  return values.length > 10 ? `${shown} and ${values.length - 10} more` : shown;
}

function show(value: unknown): string {
  return shorten(JSON.stringify(value));
}

export function quote(text: unknown): string {
  return `“${shorten(String(text))}”`;
}

function shorten(text: string): string {
  return text.length > MAX_QUOTE ? `${text.slice(0, MAX_QUOTE)}…` : text;
}
