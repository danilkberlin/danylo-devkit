/** A part of a text, in UTF-16 code units like `String.slice`. `end` is after the last one. */
export interface Span {
  start: number;
  end: number;
}

export interface PatternScan {
  /** The capturing groups in order, with their names. */
  groups: (string | null)[];
  /** The first mistake that the scan knows, for patterns that the engine rejects. */
  problem: PatternProblem | null;
  /**
   * The first repeated group that has something in it that can repeat too, such as `(a+)+`. If
   * there is one inside another, the outer one.
   * Most patterns that take forever have one, but many harmless ones do too.
   */
  nested: Span | null;
}

export interface PatternProblem {
  index: number;
  message: string;
  hint: string;
}

interface Group {
  start: number;
  /** Something in the group can match a different number of times. */
  varies: boolean;
}

const QUANTIFIER = /(?:[*+?]|\{(\d+)(?:(,)(\d*))?\})\??/y;
const GROUP_START = /\((?:\?(?:[:=!]|<[=!]|<([^>]*)>|[a-z-]*:))?/y;

/** Reads the structure of a pattern. Works for invalid patterns too, as far as possible. */
export function scanPattern(pattern: string, flags: string): PatternScan {
  const nestedClasses = flags.includes("v");
  const names: (string | null)[] = [];
  const open: Group[] = [{ start: 0, varies: false }];
  let nested: Span | null = null;
  let problem: PatternProblem | null = null;
  /** What a quantifier would repeat. */
  let atom: Group | null = null;

  const fail = (index: number, message: string, hint: string) => {
    problem ??= { index, message, hint };
  };

  for (let index = 0; index < pattern.length;) {
    const current = open.at(-1) as Group;
    const char = pattern[index];
    QUANTIFIER.lastIndex = index;
    const quantifier = QUANTIFIER.exec(pattern);

    if (quantifier) {
      const [text, min, comma, max] = quantifier;
      if (!atom) {
        fail(
          index,
          `There is nothing that “${text}” can repeat.`,
          `Write “\\${text}” to match the character itself.`,
        );
      } else {
        const { varies, repeats } = quantifierKind(text, min, comma, max);
        if (atom.varies && repeats && atom.start <= (nested?.start ?? Infinity)) {
          nested = { start: atom.start, end: index + text.length };
        }
        current.varies ||= varies || atom.varies;
      }
      atom = null;
      index += text.length;
    } else if (char === "\\") {
      if (index === pattern.length - 1) {
        fail(
          index,
          "The pattern ends with a single “\\”.",
          "Write “\\\\” to match a backslash, or add the character to escape.",
        );
      }
      atom = { start: index, varies: false };
      index += 2;
    } else if (char === "[") {
      const end = classEnd(pattern, index, nestedClasses);
      if (end === null) {
        fail(index, "The “[” has no closing “]”.", "Add “]”, or write “\\[” to match a bracket.");
      }
      atom = { start: index, varies: false };
      index = end ?? pattern.length;
    } else if (char === "(") {
      GROUP_START.lastIndex = index;
      const [text, name] = GROUP_START.exec(pattern) as RegExpExecArray;
      if (text === "(") names.push(null);
      if (name !== undefined) names.push(decodeName(name));
      open.push({ start: index, varies: false });
      atom = null;
      // An unknown kind of group, such as `(?>a)`. The engine explains it.
      index += text === "(" && pattern[index + 1] === "?" ? 2 : text.length;
    } else if (char === ")") {
      if (open.length === 1) {
        fail(index, "The “)” has no opening “(”.", "Add “(”, or write “\\)” to match it.");
      } else {
        open.pop();
        (open.at(-1) as Group).varies ||= current.varies;
      }
      atom = current;
      index++;
    } else {
      atom = char === "|" || char === "^" ? null : { start: index, varies: false };
      index++;
    }
  }

  const unclosed = open[1] && open.at(-1);
  if (unclosed) {
    fail(
      unclosed.start,
      "The “(” has no closing “)”.",
      "Add “)”, or write “\\(” to match a parenthesis.",
    );
  }
  return { groups: names, problem, nested };
}

function quantifierKind(text: string, min?: string, comma?: string, max?: string) {
  // `{3}` always repeats the same number of times. All others can vary.
  const varies = min === undefined || (comma !== undefined && min !== max);
  const isOptional = text.startsWith("?");
  const highest = min === undefined ? (isOptional ? 1 : Infinity) : comma ? max || Infinity : min;
  return { varies, repeats: Number(highest) > 1 };
}

/** The index after a class such as `[a-z]`, or `null` if it never ends. */
function classEnd(pattern: string, start: number, isNestable: boolean): number | null {
  let depth = 0;
  for (let index = start; index < pattern.length; index++) {
    const char = pattern[index];
    if (char === "\\") index++;
    else if (char === "[" && (isNestable || index === start)) depth++;
    else if (char === "]" && --depth === 0) return index + 1;
  }
  return null;
}

/** Names can have escapes: `(?<a>…)` is the group `a`. */
const decodeName = (name: string) =>
  name
    .replace(/\\u\{([\da-f]{1,6})\}/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/\\u([\da-f]{4})/gi, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );
