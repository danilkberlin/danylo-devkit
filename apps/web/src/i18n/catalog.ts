/** A message catalog: nested objects with ICU message strings. */
export interface Catalog {
  [key: string]: string | Catalog;
}

/** Optional in translations: see `manifest-text.ts`. */
const OPTIONAL_NAMESPACE = "manifests";

function keysOf(catalog: Catalog, prefix = ""): string[] {
  return Object.entries(catalog).flatMap(([key, value]) =>
    typeof value === "string" ? [prefix + key] : keysOf(value, `${prefix}${key}.`),
  );
}

/** Throws when a catalog lacks keys of the English one, has unknown ones, or empty texts. */
export function checkCatalog(locale: string, catalog: Catalog, english: Catalog): void {
  const expected = new Set(keysOf(english));
  const actual = new Set(
    keysOf(catalog).filter((key) => !key.startsWith(`${OPTIONAL_NAMESPACE}.`)),
  );
  const isEmpty = (key: string) =>
    key.split(".").reduce<string | Catalog | undefined>((node, part) => {
      return typeof node === "object" ? node[part] : undefined;
    }, catalog) === "";

  const problems = [
    ...[...expected].filter((key) => !actual.has(key)).map((key) => `missing: ${key}`),
    ...[...actual].filter((key) => !expected.has(key)).map((key) => `unknown: ${key}`),
    ...[...actual].filter(isEmpty).map((key) => `empty: ${key}`),
  ];
  if (problems.length > 0) {
    throw new Error(
      `messages/${locale}.json doesn't match messages/en.json:\n${problems.map((p) => `- ${p}`).join("\n")}`,
    );
  }
}
