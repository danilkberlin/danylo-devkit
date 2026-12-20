export type NamingConvention = "pascal" | "camel" | "snake";

/** Longest chain of names that a type name is made of, e.g. 2 for `BillingAddress`. */
const MAX_PARTS = 4;

const capitalize = (word: string) => {
  const [first = "", ...rest] = word;
  return first.toUpperCase() + rest.join("").toLowerCase();
};

/**
 * Writes a key as a name in code: letters, digits and `_`, not starting with a digit.
 * `HTTPServer-id` becomes `HttpServerId`, `httpServerId` or `http_server_id`. The result
 * is empty when the key has no letters or digits, and can be a reserved word.
 */
export function convertCase(text: string, convention: NamingConvention): string {
  const words = text
    .replace(/([\p{Ll}\p{Nd}])(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    // Characters that can't be part of a name, such as the letter-like “ⸯ”, separate words.
    .split(/(?:[^\p{ID_Continue}]|_)+/u)
    .filter(Boolean);
  const name =
    convention === "snake"
      ? words.map((word) => word.toLowerCase()).join("_")
      : words
          .map((word, i) =>
            i === 0 && convention === "camel" ? word.toLowerCase() : capitalize(word),
          )
          .join("");
  return name === "" || /^\p{ID_Start}/u.test(name) ? name : `_${name}`;
}

const IRREGULAR: Readonly<Record<string, string>> = {
  caches: "cache",
  children: "child",
  cookies: "cookie",
  indices: "index",
  movies: "movie",
  people: "person",
  series: "series",
  statuses: "status",
};

/** The name of one item of a list: `Items` becomes `Item`. Covers common English plurals. */
export function singular(name: string): string {
  // Only the last word: `OrderItems`.
  let offset = name.length;
  while (offset > 0 && !/\p{Lu}/u.test(name[offset] ?? "")) offset--;
  const start = name.slice(0, offset);
  const last = name.slice(offset);
  const lower = last.toLowerCase();
  if (Object.hasOwn(IRREGULAR, lower)) return start + capitalize(IRREGULAR[lower] ?? "");
  if (/.{2}ies$/.test(last)) return `${start}${last.slice(0, -3)}y`;
  if (/(?:ss|sh|ch|x|zz)es$/.test(last)) return start + last.slice(0, -2);
  if (/.[^sui]s$/.test(last)) return start + last.slice(0, -1);
  return name;
}

/**
 * Finds a name for each type. A path has the names from the root to the type. Types use
 * the last part; those that would share a name get the parts before it as well:
 * `BillingAddress` and `ShippingAddress`. What is still the same gets a number. With
 * `ignoreCase`, names that only differ in upper and lower case are the same.
 */
export function uniqueNames(
  paths: readonly (readonly string[])[],
  reservedNames: ReadonlySet<string>,
  ignoreCase = false,
): string[] {
  const fold = (name: string) => (ignoreCase ? name.toLowerCase() : name);
  const reserved = new Set([...reservedNames].map(fold));
  const lengths = paths.map(() => 1);
  const names = paths.map((path) => path.at(-1) ?? "");
  for (let round = 1; round < MAX_PARTS; round++) {
    const counts = countBy(names.map(fold));
    let changed = false;
    paths.forEach((path, i) => {
      const name = fold(names[i] ?? "");
      const length = lengths[i] ?? 1;
      if (length === path.length || (counts.get(name) === 1 && !reserved.has(name))) return;
      lengths[i] = length + 1;
      names[i] = path.slice(-length - 1).join("");
      changed = true;
    });
    if (!changed) break;
  }

  // Names that are unique already stay as they are, wherever they appear.
  const counts = countBy(names.map(fold));
  const addNumber = numberer(new Set([...reserved, ...names.map(fold)]), fold);
  const taken = new Set(reserved);
  return names.map((name) => {
    const folded = fold(name);
    if (counts.get(folded) === 1 && !reserved.has(folded)) return name;
    if (!taken.has(folded)) {
      taken.add(folded);
      return name;
    }
    return addNumber(name);
  });
}

/**
 * Names for the properties of one object. A key that is a valid name already keeps it,
 * even when another key would become the same: `firstName` next to `first-name`.
 */
export function propertyNames(keys: readonly string[], convention: NamingConvention): string[] {
  const names = keys.map((key) => convertCase(key, convention) || "field");
  const addNumber = numberer(new Set(names));
  const taken = new Set(keys.filter((key, i) => key === names[i]));
  return names.map((name, i) => {
    if (keys[i] === name) return name;
    if (!taken.has(name)) {
      taken.add(name);
      return name;
    }
    return addNumber(name);
  });
}

/** Returns a function that adds the first free number to a name, from 2 on. */
function numberer(used: Set<string>, fold = (name: string) => name): (name: string) => string {
  const last = new Map<string, number>();
  return (name) => {
    // `a1` with the number 2 would look like `a12`.
    const prefix = /\p{Nd}$/u.test(name) ? `${name}_` : name;
    let number = last.get(prefix) ?? 1;
    do number++;
    while (used.has(fold(`${prefix}${number}`)));
    last.set(prefix, number);
    used.add(fold(`${prefix}${number}`));
    return `${prefix}${number}`;
  };
}

function countBy(names: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return counts;
}
