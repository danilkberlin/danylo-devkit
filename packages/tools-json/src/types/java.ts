import { allowedNames } from "./emit";
import type { ObjectType, Property, TypeModel, TypeVariant, ValueType } from "./infer";
import { rootObject } from "./typescript";

export interface JavaOptions {
  /** How to write objects, `record` by default. A `class` has getters and setters. */
  style?: "record" | "class";
  /** Whether properties with another name than the key get `@JsonProperty`, `true` by default. */
  jackson?: boolean;
}

/**
 * Names that the generated code uses, and those of `java.lang` that data could have, for
 * `reservedNames` of `inferTypes`.
 */
export const JAVA_RESERVED_NAMES: readonly string[] = (
  "List Map JsonProperty Boolean Byte Character Class ClassLoader Comparable Deprecated Double " +
  "Enum Error Exception Float FunctionalInterface Integer Iterable Long Math Module Number " +
  "Object Override Package Process Record Runnable Runtime Short String System Thread " +
  "Throwable Void"
).split(" ");

const RESERVED_PROPERTIES = new Set(
  (
    "abstract assert boolean break byte case catch char class const continue default do double " +
    "else enum extends final finally float for goto if implements import instanceof int " +
    "interface long native new package private protected public return short static strictfp " +
    "super switch synchronized this throw throws transient try void volatile while true false " +
    // Methods that every object has. Components of records can't replace them.
    "null clone finalize getClass hashCode notify notifyAll toString wait"
  ).split(" "),
);

/**
 * Writes the types as Java 17, in one file with the name of the model. All other types are
 * inside the first one, because a file can only have one public type. Infer the model with
 * `ignoreCase` and camel case.
 */
export function emitJava(
  model: TypeModel,
  { style = "record", jackson = true }: JavaOptions = {},
): string {
  const root = rootObject(model);
  const write = style === "record" ? recordText : classText;
  const nested = model.types
    // Objects without known properties are maps.
    .filter((type) => type !== root && type.properties.length > 0)
    .map((type) => write(type, jackson, [], false));

  const code = root
    ? write(root, jackson, nested, true)
    : [
        `// The JSON is ${documentedType(model.root)}.`,
        `public final class ${model.name} {`,
        ...members([[`private ${model.name}() {`, "}"], ...nested]),
        "}",
      ];
  const text = code.map((line) => `${line}\n`).join("");

  const uses = (name: string) => code.some((line) => line.includes(name));
  const imports = [
    uses("@JsonProperty(") && "import com.fasterxml.jackson.annotation.JsonProperty;\n",
    uses("List<") && "import java.util.List;\n",
    uses("Map<") && "import java.util.Map;\n",
  ].filter((line) => line !== false);
  return imports.length > 0 ? `${imports.join("")}\n${text}` : text;
}

type Lines = string[];

/** Members of a type: indented, with an empty line between them. */
const members = (blocks: readonly Lines[]): Lines =>
  blocks.flatMap((lines, i) => [
    ...(i > 0 ? [""] : []),
    ...lines.map((line) => (line === "" ? "" : `    ${line}`)),
  ]);

function recordText(type: ObjectType, jackson: boolean, nested: Lines[]): Lines {
  const fields = fieldsOf(type, jackson);
  const components = fields.map(({ annotation, type, name, comment }, i) => {
    const separator = i < fields.length - 1 ? "," : "";
    return `    ${annotation ? `${annotation} ` : ""}${type} ${name}${separator}${comment}`;
  });
  return [`public record ${type.name}(`, ...components, ") {", ...members(nested), "}"];
}

function classText(type: ObjectType, jackson: boolean, nested: Lines[], isRoot: boolean): Lines {
  const fields = fieldsOf(type, jackson);
  const declarations = fields.flatMap(({ annotation, type, name, comment }) => [
    ...(annotation ? [annotation] : []),
    `private ${type} ${name};${comment}`,
  ]);
  const accessors = fields.flatMap(({ type, name }) => {
    const suffix = accessorSuffix(name);
    return [
      [
        `public ${type} ${type === "boolean" ? "is" : "get"}${suffix}() {`,
        `    return ${name};`,
        "}",
      ],
      [`public void set${suffix}(${type} ${name}) {`, `    this.${name} = ${name};`, "}"],
    ];
  });
  return [
    `public ${isRoot ? "" : "static "}class ${type.name} {`,
    ...members([...(fields.length > 0 ? [declarations] : []), ...accessors, ...nested]),
    "}",
  ];
}

/**
 * The name in getters and setters. As in the JavaBeans rules, `aB` stays as it is: from
 * `getAB`, libraries would read the property `AB` or `ab`.
 */
function accessorSuffix(name: string): string {
  const [first = "", second = ""] = name;
  const upper = first.toUpperCase();
  const isReversible = upper.length === first.length && upper.toLowerCase() === first;
  const startsWithOneCapital = second === second.toLowerCase();
  return isReversible && startsWithOneCapital ? upper + name.slice(first.length) : name;
}

interface Field {
  name: string;
  type: string;
  /** Empty if there is none. */
  annotation: string;
  comment: string;
}

function fieldsOf({ properties }: ObjectType, jackson: boolean): Field[] {
  const names = allowedNames(properties, (name) =>
    RESERVED_PROPERTIES.has(name) ? `${name}_` : name,
  );
  return properties.map(({ key, optional, type }: Property, i) => {
    const name = names[i] ?? key;
    const isRenamed = name !== key;
    // For Jackson, an empty name means that there is none.
    const isAnnotated = isRenamed && jackson && key !== "";
    // In JSON, a key has only escape sequences that Java knows too, also in comments.
    const text = JSON.stringify(key);
    const notes = [
      // `Object` doesn't say what the value can be.
      ...(type.variants.length > 1 ? [documentedType(type)] : []),
      ...(isRenamed && !isAnnotated ? [`JSON key ${text}`] : []),
    ];
    return {
      name,
      type: javaType(type, !optional && !type.nullable),
      annotation: isAnnotated ? `@JsonProperty(${text})` : "",
      comment: notes.length > 0 ? ` // ${notes.join(", ")}` : "",
    };
  });
}

const PRIMITIVES = { integer: "long", number: "double", boolean: "boolean" } as const;
const BOXED = { string: "String", integer: "Long", number: "Double", boolean: "Boolean" } as const;

/** `isPresent`: never missing or `null`, so that a primitive type is enough. */
function javaType({ variants }: ValueType, isPresent = false): string {
  const [variant] = variants;
  // Java has no type for "one of these".
  if (variant === undefined || variants.length > 1) return "Object";
  if (isPresent && variant.kind in PRIMITIVES) {
    return PRIMITIVES[variant.kind as keyof typeof PRIMITIVES];
  }
  return variantText(variant, javaType);
}

/** Everything that a value can be, for comments. */
function documentedType({ nullable, variants }: ValueType): string {
  const parts = variants.map((variant) => variantText(variant, documentedType));
  if (nullable) parts.push("null");
  return parts.join(" or ") || "Object";
}

function variantText(variant: TypeVariant, itemsText: (items: ValueType) => string): string {
  switch (variant.kind) {
    case "object":
      return variant.type.properties.length > 0 ? variant.type.name : "Map<String, Object>";
    case "array":
      return `List<${itemsText(variant.items)}>`;
    default:
      return BOXED[variant.kind];
  }
}
