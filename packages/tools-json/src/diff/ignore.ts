import { type JsonTree, keyOf } from "../tree/tree";

/** An object key, or a position in an array. */
export type Segment = string | number;

/** One part of a pattern, linked to the part that has to match below it. */
export interface Step {
  matches: (segment: Segment) => boolean;
  /** Also looks for the match further down, at any depth. */
  deep: boolean;
  next: Step | null;
}

const NAME = /[^.[\]]+/y;
const BRACKETS = /\[\s*(?:(\*)|(\d+)|'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\s*\]/y;

/**
 * Reads a path such as `$.users[*].updatedAt`. Without the `$` it matches at any depth.
 * `*` stands for any text in a key, `[*]` for any item, `**` or `..` for any number of levels.
 * Returns `null` when the pattern is not valid.
 */
export function parsePattern(pattern: string): Step | null {
  const steps: Omit<Step, "next">[] = [];
  let offset = pattern.startsWith("$") ? 1 : 0;
  let deep = offset === 0;
  const add = (matches: Step["matches"]) => {
    steps.push({ matches, deep });
    deep = false;
  };

  while (offset < pattern.length) {
    const first = offset === 0;
    const dot = pattern.charAt(offset) === ".";
    if (dot) offset++;
    if (dot && pattern.charAt(offset) === ".") {
      offset++;
      deep = true;
    }
    if (pattern.charAt(offset) === "[") {
      // `a.[0]` is a typo, `a..[0]` is not.
      if (dot && !deep) return null;
      BRACKETS.lastIndex = offset;
      const match = BRACKETS.exec(pattern);
      const matches = match && bracketMatcher(match);
      if (!matches) return null;
      add(matches);
      offset = BRACKETS.lastIndex;
      continue;
    }
    NAME.lastIndex = offset;
    const name = NAME.exec(pattern)?.[0];
    if (name === undefined || (!dot && !first)) return null;
    offset += name.length;
    if (name === "**") deep = true;
    else add(globMatcher(name));
  }
  // `meta.**` is everything below `meta`.
  if (deep && steps.length > 0) add(() => true);

  return steps.reduceRight<Step | null>((next, step) => ({ ...step, next }), null);
}

/** Marks the nodes that match one of the patterns. What is below them is not marked. */
export function ignoredNodes(tree: JsonTree, patterns: readonly Step[]): Uint8Array {
  const ignored = new Uint8Array(tree.types.length);
  if (patterns.length === 0) return ignored;

  // For each depth, the steps that the children of the current node at that depth can match.
  const active: Step[][] = [[...patterns]];
  for (let node = 1; node < tree.types.length;) {
    const depth = tree.depths[node] ?? 1;
    const segment = keyOf(tree, node) ?? tree.indexes[node] ?? 0;
    const below = new Set<Step>();
    let matched = false;
    for (const step of active[depth - 1] ?? []) {
      if (step.deep) below.add(step);
      if (!step.matches(segment)) continue;
      if (step.next) below.add(step.next);
      else matched = true;
    }
    active[depth] = [...below];
    if (matched) ignored[node] = 1;
    node = matched ? (tree.nexts[node] ?? Infinity) : node + 1;
  }
  return ignored;
}

function bracketMatcher([, any, index, single, double]: RegExpExecArray): Step["matches"] | null {
  if (any !== undefined) return () => true;
  if (index !== undefined) return (segment) => segment === Number(index);
  const key = unescape(single ?? double ?? "");
  return key === null ? null : (segment) => segment === key;
}

/** Text of a quoted key, which has JSON's escape sequences and `\'`. */
function unescape(text: string): string | null {
  const json = text.replace(/\\.|"/g, (match) =>
    match === "\\'" ? "'" : match === '"' ? '\\"' : match,
  );
  try {
    return JSON.parse(`"${json}"`) as string;
  } catch {
    return null;
  }
}

function globMatcher(glob: string): Step["matches"] {
  // Like in JSONPath, `.*` includes the items of arrays.
  if (glob === "*") return () => true;
  const [start = "", ...rest] = glob.split("*");
  const end = rest.pop();
  if (end === undefined) return (segment) => segment === glob;

  return (segment) => {
    if (typeof segment === "number" || !segment.startsWith(start)) return false;
    let offset = start.length;
    for (const part of rest) {
      const found = segment.indexOf(part, offset);
      if (found === -1) return false;
      offset = found + part.length;
    }
    return segment.length - end.length >= offset && segment.endsWith(end);
  };
}
