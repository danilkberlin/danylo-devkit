import type { ObjectType, TypeModel, TypeVariant, ValueType } from "./infer";
import { propertyKey, rootObject } from "./typescript";

export interface ZodOptions {
  /** Whether to export the schemas and types, `true` by default. */
  exported?: boolean;
}

/**
 * Writes the types as Zod 4 schemas, each with the TypeScript type that it has. Like in
 * `emitTypeScript`, properties have the keys of the JSON.
 */
export function emitZod(model: TypeModel, { exported = true }: ZodOptions = {}): string {
  const prefix = exported ? "export " : "";
  const declare = (name: string, schema: string) =>
    `${prefix}const ${schemaName(name)} = ${schema};\n` +
    `${prefix}type ${name} = z.infer<typeof ${schemaName(name)}>;`;

  const declarations = dependenciesFirst(model.types).map((type) =>
    declare(type.name, objectSchema(type)),
  );
  if (!rootObject(model)) declarations.push(declare(model.name, valueSchema(model.root)));
  return `import { z } from "zod";\n\n${declarations.join("\n\n")}\n`;
}

const schemaName = (type: string) => `${type}Schema`;

/** A schema is a constant, so those it uses have to come before it. */
function dependenciesFirst(types: readonly ObjectType[]): ObjectType[] {
  // A set keeps the order in which the types were added.
  const sorted = new Set<ObjectType>();
  const addValue = ({ variants }: ValueType): void => {
    for (const variant of variants) {
      if (variant.kind === "array") addValue(variant.items);
      if (variant.kind === "object") addType(variant.type);
    }
  };
  const addType = (type: ObjectType): void => {
    if (sorted.has(type)) return;
    for (const property of type.properties) addValue(property.type);
    sorted.add(type);
  };
  types.forEach(addType);
  return [...sorted];
}

function objectSchema({ properties }: ObjectType): string {
  // `z.object({})` would remove all keys.
  if (properties.length === 0) return "z.record(z.string(), z.unknown())";
  const lines = properties.map(({ key, optional, type }) => {
    // Without brackets, this key would set the prototype of the literal.
    const name = key === "__proto__" ? '["__proto__"]' : propertyKey(key);
    return `  ${name}: ${valueSchema(type, optional)},`;
  });
  return `z.object({\n${lines.join("\n")}\n})`;
}

function valueSchema({ nullable, variants }: ValueType, optional = false): string {
  const schemas = variants.map(variantSchema);
  const [first] = schemas;
  if (first === undefined) {
    return (nullable ? "z.null()" : "z.unknown()") + (optional ? ".optional()" : "");
  }
  const schema = schemas.length > 1 ? `z.union([${schemas.join(", ")}])` : first;
  if (nullable) return schema + (optional ? ".nullish()" : ".nullable()");
  return schema + (optional ? ".optional()" : "");
}

function variantSchema(variant: TypeVariant): string {
  switch (variant.kind) {
    case "object":
      return schemaName(variant.type.name);
    case "array":
      return `z.array(${valueSchema(variant.items)})`;
    // `z.int()` would reject long IDs, and whole numbers in a sample can be a coincidence.
    case "integer":
      return "z.number()";
    default:
      return `z.${variant.kind}()`;
  }
}
