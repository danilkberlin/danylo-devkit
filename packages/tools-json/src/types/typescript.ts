import type { ObjectType, TypeModel, TypeVariant, ValueType } from "./infer";

export interface TypeScriptOptions {
  /** How to declare objects, `interface` by default. Other types are always a `type`. */
  declaration?: "interface" | "type";
  /** Whether to export the declarations, `true` by default. */
  exported?: boolean;
}

/**
 * Names of built-in types, for `reservedNames` of `inferTypes`. They would be allowed in a
 * module, but a `Date` that isn't the usual one is confusing.
 */
export const TYPESCRIPT_RESERVED_NAMES: readonly string[] = [
  ..."Array BigInt Boolean Date Error Function Infinity Intl Iterator JSON Map Math".split(" "),
  ..."NaN Number Object Partial Pick Promise Proxy Readonly Record Reflect RegExp".split(" "),
  ..."Required Set String Symbol WeakMap WeakSet".split(" "),
];

/**
 * Writes the types as TypeScript. Properties have the keys of the JSON, whatever the naming
 * convention of the model, because that is what `JSON.parse` returns.
 */
export function emitTypeScript(
  model: TypeModel,
  { declaration = "interface", exported = true }: TypeScriptOptions = {},
): string {
  const prefix = exported ? "export " : "";
  const declarations = model.types.map((type) =>
    declaration === "interface"
      ? `${prefix}interface ${type.name} ${objectText(type)}`
      : `${prefix}type ${type.name} = ${objectText(type)};`,
  );
  if (!rootObject(model)) {
    declarations.unshift(`${prefix}type ${model.name} = ${typeText(model.root)};`);
  }
  return `${declarations.join("\n\n")}\n`;
}

/** The type of the whole sample, if it is an object and nothing else. */
export function rootObject({ name, types }: TypeModel): ObjectType | undefined {
  return types[0]?.name === name ? types[0] : undefined;
}

/** A key in an object type or literal, in quotes if it needs them. */
export function propertyKey(key: string): string {
  return /^[$_\p{ID_Start}][$\p{ID_Continue}]*$/u.test(key) ? key : JSON.stringify(key);
}

function objectText({ properties }: ObjectType): string {
  // `{}` would allow anything except null, such as a number.
  if (properties.length === 0) return "{\n  [key: string]: unknown;\n}";
  const lines = properties.map(
    ({ key, optional, type }) => `  ${propertyKey(key)}${optional ? "?" : ""}: ${typeText(type)};`,
  );
  return `{\n${lines.join("\n")}\n}`;
}

function typeText({ nullable, variants }: ValueType): string {
  const parts = variants.map(variantText);
  if (nullable) parts.push("null");
  return parts.join(" | ") || "unknown";
}

function variantText(variant: TypeVariant): string {
  switch (variant.kind) {
    case "object":
      return variant.type.name;
    case "array": {
      const { nullable, variants } = variant.items;
      const items = typeText(variant.items);
      return variants.length + Number(nullable) > 1 ? `(${items})[]` : `${items}[]`;
    }
    case "integer":
      return "number";
    default:
      return variant.kind;
  }
}
