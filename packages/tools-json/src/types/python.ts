import { allowedNames, dependenciesFirst } from "./emit";
import type { ObjectType, TypeModel, TypeVariant, ValueType } from "./infer";
import { rootObject } from "./typescript";

/** Names that the generated code imports, for `reservedNames` of `inferTypes`. */
export const PYTHON_RESERVED_NAMES: readonly string[] =
  "Any BaseModel ConfigDict Field RootModel None True False".split(" ");

/** Keywords, and the types in annotations: a field `int` would hide the type from those after it. */
const PYTHON_WORDS =
  "and as assert async await break class continue def del elif else except finally for from " +
  "global if import in is lambda nonlocal not or pass raise return try while with yield " +
  "bool float int list str";

/** Attributes of `BaseModel`, which fields can't replace. */
const MODEL_ATTRIBUTES =
  "construct copy dict from_orm json parse_file parse_obj parse_raw schema schema_json " +
  "update_forward_refs validate model_computed_fields model_config model_construct model_copy " +
  "model_dump model_dump_json model_extra model_fields model_fields_set model_json_schema " +
  "model_parametrized_name model_post_init model_rebuild model_validate model_validate_json " +
  "model_validate_strings";

const RESERVED_FIELDS = new Set(`${PYTHON_WORDS} ${MODEL_ATTRIBUTES}`.split(" "));

/**
 * Writes the types as Pydantic v2 models. Fields have the names of the model, so infer it
 * with a naming convention. An alias keeps the key of the JSON where it is different.
 */
export function emitPython(model: TypeModel): string {
  const typeNames = new Set(model.types.map(({ name }) => name));
  // A class has to come after those it uses.
  const classes = dependenciesFirst(model.types).map((type) => classText(type, typeNames));
  if (!rootObject(model)) {
    classes.push(`class ${model.name}(RootModel[${typeText(model.root)}]):\n    pass`);
  }
  const code = classes.join("\n\n\n");

  const uses = (name: string) => new RegExp(`(?<![\\p{L}\\p{N}_"])${name}\\b`, "u").test(code);
  const imports = ["BaseModel", "ConfigDict", "Field", "RootModel"].filter(uses);
  return [
    ...(uses("Any") ? ["from typing import Any\n\n"] : []),
    `from pydantic import ${imports.join(", ")}\n\n\n`,
    `${code}\n`,
  ].join("");
}

function classText({ name, properties }: ObjectType, typeNames: ReadonlySet<string>): string {
  const head = `class ${name}(BaseModel):\n`;
  // Without it, a model drops all keys that it doesn't know.
  if (properties.length === 0) return `${head}    model_config = ConfigDict(extra="allow")`;
  const names = allowedNames(properties, (field) => {
    // Pydantic ignores fields with an underscore at the start.
    if (field.startsWith("_")) return `field${field}`;
    return RESERVED_FIELDS.has(field) || typeNames.has(field) ? `${field}_` : field;
  });
  const lines = properties.map(({ key, optional, type }, i) => {
    const field = names[i] ?? key;
    const annotation = typeText(optional ? { ...type, nullable: true } : type);
    // The escape sequences of JSON mean the same in Python.
    const alias = field === key ? "" : `alias=${JSON.stringify(key)}`;
    const value = alias
      ? ` = Field(${optional ? "default=None, " : ""}${alias})`
      : optional
        ? " = None"
        : "";
    return `    ${field}: ${annotation}${value}`;
  });
  return head + lines.join("\n");
}

function typeText({ nullable, variants }: ValueType): string {
  const parts = variants.map(variantText);
  if (nullable) parts.push("None");
  return parts.join(" | ") || "Any";
}

function variantText(variant: TypeVariant): string {
  switch (variant.kind) {
    case "object":
      return variant.type.name;
    case "array":
      return `list[${typeText(variant.items)}]`;
    case "string":
      return "str";
    case "integer":
      return "int";
    case "number":
      return "float";
    case "boolean":
      return "bool";
  }
}
