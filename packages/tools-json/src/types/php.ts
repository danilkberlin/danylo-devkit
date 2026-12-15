import { allowedNames } from "./emit";
import type { ObjectType, TypeModel, TypeVariant, ValueType } from "./infer";
import { rootObject } from "./typescript";

const PHP_KEYWORDS =
  "abstract and array as break callable case catch class clone const continue declare default " +
  "do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile enum eval " +
  "exit die extends final finally fn for foreach function global goto if implements include " +
  "include_once instanceof insteadof interface isset list match namespace new or print private " +
  "protected public readonly require require_once return static switch throw trait try unset " +
  "use var while xor yield self parent int float bool string true false null void iterable " +
  "object mixed never resource numeric";

/** Classes of PHP itself, and of extensions that are usually there. */
const PHP_CLASSES =
  "AllowDynamicProperties ArithmeticError ArrayAccess ArrayIterator ArrayObject AssertionError " +
  "Attribute BackedEnum CachingIterator Closure Collator CompileError Countable DateError " +
  "DateException DateInterval DatePeriod DateTime DateTimeImmutable DateTimeInterface " +
  "DateTimeZone Deprecated Directory DirectoryIterator DomainException Error ErrorException " +
  "Exception Fiber FilesystemIterator Generator HashContext Iterator IteratorAggregate " +
  "JsonException JsonSerializable LengthException Locale LogicException MessageFormatter " +
  "Normalizer NumberFormatter OutOfBoundsException OutOfRangeException OverflowException " +
  "Override ParseError RangeException Reflection ReflectionClass ReflectionException " +
  "ReflectionObject ReflectionProperty Reflector RoundingMode RuntimeException " +
  "SensitiveParameter Serializable SessionHandler StreamBucket Stringable Throwable " +
  "Transliterator Traversable TypeError UnitEnum ValueError WeakMap WeakReference";

/** Names that classes can't have, for `reservedNames` of `inferTypes` with `ignoreCase`. */
export const PHP_RESERVED_NAMES: readonly string[] = `${PHP_KEYWORDS} ${PHP_CLASSES}`.split(" ");

/**
 * Writes the types as readonly classes for PHP 8.3. Infer the model with `ignoreCase` and
 * with a naming convention. A comment has the key of the JSON where the property has
 * another name.
 */
export function emitPhp(model: TypeModel): string {
  const root = rootObject(model);
  const classes = model.types
    // Objects without known properties are arrays, as `json_decode` can return them.
    .filter((type) => type === root || type.properties.length > 0)
    .map(classText);
  // PHP has no name for a type that isn't a class.
  if (!root) classes.unshift(`// The JSON is ${documentedType(model.root)}.`);
  return `<?php\n\ndeclare(strict_types=1);\n\n${classes.join("\n\n")}\n`;
}

function classText({ name, properties }: ObjectType): string {
  const head = `final readonly class ${name}\n{`;
  if (properties.length === 0) return `${head}\n}`;
  const names = allowedNames(properties, (property) => (property === "this" ? "this_" : property));
  const parameters = properties.map(({ key, optional, type }, i) => {
    const variable = `$${names[i] ?? key}`;
    const value = optional ? { ...type, nullable: true } : type;
    const native = nativeType(value);
    const documented = documentedType(value);
    const renamed = variable !== `$${key}`;
    return {
      optional,
      code: `        public ${native} ${variable}${optional ? " = null" : ""},`,
      comment:
        renamed || native.includes("array")
          ? `     * @param ${documented} ${variable}${renamed ? ` JSON key ${commentKey(key)}` : ""}`
          : null,
    };
  });
  // Parameters with a default value have to be the last ones.
  const sorted = [
    ...parameters.filter(({ optional }) => !optional),
    ...parameters.filter(({ optional }) => optional),
  ];
  const comments = sorted.flatMap(({ comment }) => comment ?? []);
  return [
    head,
    ...(comments.length > 0 ? ["    /**", ...comments, "     */"] : []),
    "    public function __construct(",
    ...sorted.map(({ code }) => code),
    "    ) {",
    "    }",
    "}",
  ].join("\n");
}

/** A key in quotes that can't end the comment. */
const commentKey = (key: string) => JSON.stringify(key).replaceAll("*/", "*\\/");

/** The type in the code. It can't say what is in an array. */
function nativeType({ nullable, variants }: ValueType): string {
  const parts = new Set(variants.map((variant) => variantText(variant, () => "array")));
  const [first] = parts;
  if (first === undefined) return nullable ? "null" : "mixed";
  if (nullable) return parts.size === 1 ? `?${first}` : [...parts, "null"].join("|");
  return [...parts].join("|");
}

/** The type for comments, as PHPStan and editors read it. */
function documentedType({ nullable, variants }: ValueType): string {
  const parts = variants.map((variant) =>
    variantText(variant, (items) =>
      items ? `list<${documentedType(items)}>` : "array<string, mixed>",
    ),
  );
  if (nullable) parts.push("null");
  return parts.join("|") || "mixed";
}

/** `arrayText` gets the type of the items, or nothing for an object without known properties. */
function variantText(variant: TypeVariant, arrayText: (items?: ValueType) => string): string {
  switch (variant.kind) {
    case "object":
      return variant.type.properties.length > 0 ? variant.type.name : arrayText();
    case "array":
      return arrayText(variant.items);
    case "string":
      return "string";
    case "integer":
      return "int";
    case "number":
      return "float";
    case "boolean":
      return "bool";
  }
}
