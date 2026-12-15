import type { ToolError } from "@devkit/core";

import { minifyJson } from "../format/format";
import {
  buildTree,
  childNodes,
  type JsonTree,
  keyOf,
  MAX_TREE_NODES,
  valueText,
} from "../tree/tree";

export type PrimitiveKind = "string" | "integer" | "number" | "boolean";

export interface SampleProblem extends ToolError {
  /** Index of the sample with the problem. */
  sample: number;
}

/** Everything that was seen in one place of the samples. */
export interface Shape {
  nullable: boolean;
  primitives: Set<PrimitiveKind>;
  items: Shape | null;
  object: ObjectShape | null;
}

export interface ObjectShape {
  /** How many objects were merged. */
  count: number;
  properties: Map<string, PropertyShape>;
}

export interface PropertyShape {
  /** How many of the objects have it. */
  count: number;
  shape: Shape;
}

export type MergeResult =
  { ok: true; value: Shape; warnings: SampleProblem[] } | { ok: false; error: SampleProblem };

/** Reads JSON samples and merges them into one shape that fits all of them. */
export function mergeSamples(samples: readonly string[]): MergeResult {
  const root = emptyShape();
  const warnings: SampleProblem[] = [];
  let values = 0;
  for (const [sample, text] of samples.entries()) {
    const checked = minifyJson(text);
    if (!checked.ok) return { ok: false, error: { ...checked.error, sample } };
    const tree = buildTree(text, MAX_TREE_NODES - values);
    if (!tree) return tooManyValues(sample);
    values += tree.types.length;
    for (const warning of checked.warnings) {
      warnings.push({ ...warning, hint: "Only the last one is used.", sample });
    }
    addNode(root, tree, 0);
  }
  return { ok: true, value: root, warnings };
}

function tooManyValues(sample: number): MergeResult {
  return {
    ok: false,
    error: {
      code: "too-many-values",
      message: `The JSON has more than ${MAX_TREE_NODES.toLocaleString("en")} values.`,
      hint: "Use a smaller part of it. A few items of each kind are enough.",
      severity: "error",
      sample,
    },
  };
}

function emptyShape(): Shape {
  return { nullable: false, primitives: new Set(), items: null, object: null };
}

/** Merges a value into a shape. */
function addNode(shape: Shape, tree: JsonTree, node: number): void {
  const type = tree.types[node];
  switch (type) {
    case "null":
      shape.nullable = true;
      return;
    case "array":
      shape.items ??= emptyShape();
      for (const child of childNodes(tree, node)) addNode(shape.items, tree, child);
      return;
    case "object":
      shape.object ??= { count: 0, properties: new Map() };
      addObject(shape.object, tree, node);
      return;
    case "number":
      // As it is written: 1.0 is the value of a field with fractions.
      shape.primitives.add(/^-?\d+$/.test(valueText(tree, node)) ? "integer" : "number");
      return;
    case "string":
    case "boolean":
      shape.primitives.add(type);
  }
}

function addObject(object: ObjectShape, tree: JsonTree, node: number): void {
  object.count++;
  const children = new Map<string, number>();
  // The last of duplicate keys counts.
  for (const child of childNodes(tree, node)) children.set(keyOf(tree, child) ?? "", child);
  for (const [key, child] of children) {
    let property = object.properties.get(key);
    if (!property) {
      property = { count: 0, shape: emptyShape() };
      object.properties.set(key, property);
    }
    property.count++;
    addNode(property.shape, tree, child);
  }
}

const PRIMITIVES: readonly PrimitiveKind[] = ["string", "integer", "number", "boolean"];

/** In a fixed order, so that it doesn't depend on the order of the samples. */
export function primitivesOf({ primitives }: Shape): PrimitiveKind[] {
  return PRIMITIVES.filter(
    (kind) => primitives.has(kind) && !(kind === "integer" && primitives.has("number")),
  );
}
