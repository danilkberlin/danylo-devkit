import type { ToolError } from "@devkit/core";

import { minifyJson } from "../format/format";
import {
  buildTree,
  childNodes,
  decode,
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
  /** Only with `details`: every string, in order. */
  strings: string[];
  /** Only with `details`: arrays that all have the same length, instead of `items`. */
  tuple: TupleShape | null;
}

export interface TupleShape {
  /** How many arrays were merged. */
  count: number;
  positions: Shape[];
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

export interface MergeOptions {
  /** Keeps the strings, and the positions of short arrays apart. Off by default. */
  details?: boolean;
}

/** Longer arrays are lists, also when they all have the same length. */
const MAX_TUPLE_LENGTH = 10;

export type MergeResult =
  { ok: true; value: Shape; warnings: SampleProblem[] } | { ok: false; error: SampleProblem };

/** Reads JSON samples and merges them into one shape that fits all of them. */
export function mergeSamples(
  samples: readonly string[],
  { details = false }: MergeOptions = {},
): MergeResult {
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
    addNode(root, tree, 0, details);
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
  return {
    nullable: false,
    primitives: new Set(),
    items: null,
    object: null,
    strings: [],
    tuple: null,
  };
}

/** Merges a value into a shape. */
function addNode(shape: Shape, tree: JsonTree, node: number, details: boolean): void {
  const type = tree.types[node];
  switch (type) {
    case "null":
      shape.nullable = true;
      return;
    case "array":
      addArray(shape, tree, node, details);
      return;
    case "object":
      shape.object ??= { count: 0, properties: new Map() };
      addObject(shape.object, tree, node, details);
      return;
    case "number":
      // As it is written: 1.0 is the value of a field with fractions.
      shape.primitives.add(/^-?\d+$/.test(valueText(tree, node)) ? "integer" : "number");
      return;
    case "string":
      if (details) shape.strings.push(decode(valueText(tree, node)));
      shape.primitives.add(type);
      return;
    case "boolean":
      shape.primitives.add(type);
  }
}

function addArray(shape: Shape, tree: JsonTree, node: number, details: boolean): void {
  const children = childNodes(tree, node);
  if (details && shape.items === null) {
    const fits = shape.tuple
      ? shape.tuple.positions.length === children.length
      : children.length > 1 && children.length <= MAX_TUPLE_LENGTH;
    if (fits) {
      shape.tuple ??= { count: 0, positions: children.map(emptyShape) };
      shape.tuple.count++;
      shape.tuple.positions.forEach((position, i) => {
        addNode(position, tree, children[i] ?? 0, details);
      });
      return;
    }
  }
  const items = itemsOf(shape) ?? (shape.items = emptyShape());
  for (const child of children) addNode(items, tree, child, details);
}

/** The shape of all items of an array. Gives up on keeping positions apart. */
export function itemsOf(shape: Shape): Shape | null {
  if (shape.tuple) {
    shape.items ??= emptyShape();
    for (const position of shape.tuple.positions) mergeInto(shape.items, position);
    shape.tuple = null;
  }
  return shape.items;
}

/** Adds everything that was seen in `source` to `target`. `source` can't be used afterwards. */
function mergeInto(target: Shape, source: Shape): void {
  target.nullable ||= source.nullable;
  for (const kind of source.primitives) target.primitives.add(kind);
  for (const text of source.strings) target.strings.push(text);

  const { tuple } = source;
  if (tuple && !target.items && !target.tuple) {
    target.tuple = tuple;
  } else if (tuple && target.tuple?.positions.length === tuple.positions.length) {
    target.tuple.count += tuple.count;
    for (const [i, position] of target.tuple.positions.entries()) {
      mergeInto(position, tuple.positions[i] ?? emptyShape());
    }
  } else {
    const items = itemsOf(source);
    if (items) mergeInto(itemsOf(target) ?? (target.items = emptyShape()), items);
  }

  if (!source.object) return;
  target.object ??= { count: 0, properties: new Map() };
  target.object.count += source.object.count;
  for (const [key, { count, shape }] of source.object.properties) {
    const property = target.object.properties.get(key);
    if (property) {
      property.count += count;
      mergeInto(property.shape, shape);
    } else {
      target.object.properties.set(key, { count, shape });
    }
  }
}

function addObject(object: ObjectShape, tree: JsonTree, node: number, details: boolean): void {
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
    addNode(property.shape, tree, child, details);
  }
}

const PRIMITIVES: readonly PrimitiveKind[] = ["string", "integer", "number", "boolean"];

/** In a fixed order, so that it doesn't depend on the order of the samples. */
export function primitivesOf({ primitives }: Shape): PrimitiveKind[] {
  return PRIMITIVES.filter(
    (kind) => primitives.has(kind) && !(kind === "integer" && primitives.has("number")),
  );
}
