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
import { convertCase, type NamingConvention, propertyNames, singular, uniqueNames } from "./names";

export type PrimitiveKind = "string" | "integer" | "number" | "boolean";

export type TypeVariant =
  | { kind: PrimitiveKind }
  | { kind: "array"; items: ValueType }
  | { kind: "object"; type: ObjectType };

/**
 * What a value can be, besides `null`. Several variants are a union. Without any, the
 * samples only have `null` (if `nullable`) or nothing at all, such as items of `[]`.
 */
export interface ValueType {
  nullable: boolean;
  variants: TypeVariant[];
}

export interface Property {
  /** The key in the JSON. */
  key: string;
  /** Unique in its object. The key itself, unless there is a naming convention. */
  name: string;
  /** Missing in some of the objects. Independent of `nullable`. */
  optional: boolean;
  type: ValueType;
}

export interface ObjectType {
  /** Unique in the model, in PascalCase. */
  name: string;
  properties: Property[];
}

/** The types of JSON samples, for emitters of any language. */
export interface TypeModel {
  /** Name for the whole sample. The root object has it, or else no object does. */
  name: string;
  root: ValueType;
  /**
   * Every object type once, in order of appearance. A type can come before or after one that
   * it contains, if that one appears in several places.
   */
  types: ObjectType[];
}

export interface InferOptions {
  /** Name of the root type, `Root` by default. Converted to PascalCase. */
  rootName?: string;
  /** Converts the names of properties. By default, they are the keys. */
  propertyNaming?: NamingConvention;
  /** Type names that the target language doesn't allow or already uses. */
  reservedNames?: Iterable<string>;
  /** Makes properties that are either optional or nullable both. Off by default. */
  nullAsMissing?: boolean;
}

export interface SampleProblem extends ToolError {
  /** Index of the sample with the problem. */
  sample: number;
}

/** A `Result` that also tells which sample has a problem. */
export type InferTypesResult =
  { ok: true; value: TypeModel; warnings: SampleProblem[] } | { ok: false; error: SampleProblem };

/** Infers types that fit all JSON samples. */
export function inferTypes(
  samples: readonly string[],
  { rootName = "", propertyNaming, reservedNames = [], nullAsMissing = false }: InferOptions = {},
): InferTypesResult {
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
  const reserved = new Set(reservedNames);
  let name = convertCase(rootName, "pascal") || "Root";
  while (reserved.has(name)) name += "Type";
  return {
    ok: true,
    value: new ModelBuilder(name, propertyNaming, reserved, nullAsMissing).build(root),
    warnings,
  };
}

function tooManyValues(sample: number): InferTypesResult {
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

/** Everything that was seen in one place of the samples. */
interface Shape {
  nullable: boolean;
  primitives: Set<PrimitiveKind>;
  items: Shape | null;
  object: ObjectShape | null;
}

interface ObjectShape {
  /** How many objects were merged. */
  count: number;
  properties: Map<string, PropertyShape>;
}

interface PropertyShape {
  /** How many of the objects have it. */
  count: number;
  shape: Shape;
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
function primitivesOf({ primitives }: Shape): PrimitiveKind[] {
  return PRIMITIVES.filter(
    (kind) => primitives.has(kind) && !(kind === "integer" && primitives.has("number")),
  );
}

/** Turns shapes into types, with one type for all objects that have the same properties. */
class ModelBuilder {
  /** Equal objects have the same id. */
  private readonly ids = new Map<ObjectShape, number>();
  private readonly known = new Map<string, number>();
  private readonly byId = new Map<number, ObjectType>();
  private readonly types: ObjectType[] = [];
  /** For each type, the names from the root to it. */
  private readonly paths: string[][] = [];

  constructor(
    private readonly name: string,
    private readonly propertyNaming: NamingConvention | undefined,
    private readonly reservedNames: ReadonlySet<string>,
    private readonly nullAsMissing: boolean,
  ) {}

  build(shape: Shape): TypeModel {
    const { nullable, primitives, items, object } = shape;
    const isObject = object !== null && items === null && primitives.size === 0 && !nullable;
    this.describe(shape);
    const root = this.value(shape, []);

    const reserved = new Set([...this.reservedNames, this.name]);
    const start = isObject ? 1 : 0;
    const names = uniqueNames(this.paths.slice(start), reserved);
    this.types.slice(start).forEach((type, i) => (type.name = names[i] ?? type.name));
    if (isObject && this.types[0]) this.types[0].name = this.name;
    return { name: this.name, root, types: this.types };
  }

  /** Text that only equal shapes have in common. Gives all objects inside an id. */
  private describe(shape: Shape): string {
    const parts: string[] = primitivesOf(shape);
    if (shape.nullable) parts.push("null");
    if (shape.items) parts.push(`[${this.describe(shape.items)}]`);
    if (shape.object) parts.push(String(this.identify(shape.object)));
    return parts.join("|");
  }

  private identify(object: ObjectShape): number {
    const properties = [...object.properties].map(([key, property]) => {
      const { optional, shape } = this.property(object, property);
      return `${JSON.stringify(key)}${optional ? "?" : ""}:${this.describe(shape)}`;
    });
    // Empty objects have nothing in common that would make them the same thing.
    const content = properties.length ? properties.sort().join() : `empty ${this.ids.size}`;
    const id = this.known.get(content) ?? this.known.size;
    this.known.set(content, id);
    this.ids.set(object, id);
    return id;
  }

  private property(object: ObjectShape, { count, shape }: PropertyShape) {
    const optional = count < object.count;
    if (this.nullAsMissing && optional !== shape.nullable) {
      return { optional: true, shape: { ...shape, nullable: true } };
    }
    return { optional, shape };
  }

  /** `path` has the names from the root to the value; it is empty for the root. */
  private value(shape: Shape, path: readonly string[]): ValueType {
    const variants: TypeVariant[] = primitivesOf(shape).map((kind) => ({ kind }));
    if (shape.items) {
      variants.push({ kind: "array", items: this.value(shape.items, this.itemPath(path)) });
    }
    if (shape.object) variants.push({ kind: "object", type: this.object(shape.object, path) });
    return { nullable: shape.nullable, variants };
  }

  private itemPath(path: readonly string[]): string[] {
    const list = path.at(-1) ?? this.name;
    const item = singular(list);
    // The list itself needs the name at the root: `Users` and `User`, `Root` and `RootItem`.
    return [...path.slice(0, -1), path.length === 0 && item === list ? `${list}Item` : item];
  }

  private object(object: ObjectShape, path: readonly string[]): ObjectType {
    const id = this.ids.get(object) ?? -1;
    const known = this.byId.get(id);
    if (known) return known;

    const type: ObjectType = { name: "", properties: [] };
    this.byId.set(id, type);
    this.types.push(type);
    // At the root, the name is only used when there is something besides the object.
    this.paths.push(path.length === 0 ? [`${this.name}Object`] : [...path]);
    const parents = path.length === 0 ? [this.name] : path;

    const keys = [...object.properties.keys()];
    const names = this.propertyNaming ? propertyNames(keys, this.propertyNaming) : keys;
    type.properties = [...object.properties].map(([key, property], i) => {
      const { optional, shape } = this.property(object, property);
      return {
        key,
        name: names[i] ?? key,
        optional,
        type: this.value(shape, [...parents, convertCase(key, "pascal") || "Type"]),
      };
    });
    return type;
  }
}
