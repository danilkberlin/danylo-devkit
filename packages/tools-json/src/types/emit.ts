import type { ObjectType, Property, ValueType } from "./infer";

/** The types, each after those that it uses. */
export function dependenciesFirst(types: readonly ObjectType[]): ObjectType[] {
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

/**
 * Names that the language allows for the properties of one object. `allow` returns a name as
 * it is, or changes it. What would be the same as another name gets more underscores.
 */
export function allowedNames(
  properties: readonly Property[],
  allow: (name: string) => string,
): string[] {
  const used = new Set(properties.map(({ name }) => name));
  return properties.map(({ name }) => {
    let allowed = allow(name);
    if (allowed === name) return name;
    while (used.has(allowed)) allowed += "_";
    used.add(allowed);
    return allowed;
  });
}
