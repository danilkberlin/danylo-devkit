import { convertCase, type NamingConvention, propertyNames, singular, uniqueNames } from "./names";
import {
  mergeSamples,
  type ObjectShape,
  type PrimitiveKind,
  primitivesOf,
  type PropertyShape,
  type SampleProblem,
  type Shape,
} from "./shape";

export type { PrimitiveKind, SampleProblem };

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
  /** Type names must differ in more than upper and lower case, as in PHP. Off by default. */
  ignoreCase?: boolean;
  /** Makes properties that are either optional or nullable both. Off by default. */
  nullAsMissing?: boolean;
}

/** A `Result` that also tells which sample has a problem. */
export type InferTypesResult =
  { ok: true; value: TypeModel; warnings: SampleProblem[] } | { ok: false; error: SampleProblem };

/** Infers types that fit all JSON samples. */
export function inferTypes(
  samples: readonly string[],
  {
    rootName = "",
    propertyNaming,
    reservedNames = [],
    ignoreCase = false,
    nullAsMissing = false,
  }: InferOptions = {},
): InferTypesResult {
  const merged = mergeSamples(samples);
  if (!merged.ok) return merged;
  const reserved = new Set(reservedNames);
  let name = convertCase(rootName, "pascal") || "Root";
  const fold = (text: string) => (ignoreCase ? text.toLowerCase() : text);
  const folded = new Set([...reserved].map(fold));
  while (folded.has(fold(name))) name += "Type";
  const builder = new ModelBuilder(name, propertyNaming, reserved, ignoreCase, nullAsMissing);
  return {
    ok: true,
    value: builder.build(merged.value),
    warnings: merged.warnings,
  };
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
    private readonly ignoreCase: boolean,
    private readonly nullAsMissing: boolean,
  ) {}

  build(shape: Shape): TypeModel {
    const { nullable, primitives, items, object } = shape;
    const isObject = object !== null && items === null && primitives.size === 0 && !nullable;
    this.describe(shape);
    const root = this.value(shape, []);

    const reserved = new Set([...this.reservedNames, this.name]);
    const start = isObject ? 1 : 0;
    const names = uniqueNames(this.paths.slice(start), reserved, this.ignoreCase);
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
    const content = properties.length ? properties.toSorted().join() : `empty ${this.ids.size}`;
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
