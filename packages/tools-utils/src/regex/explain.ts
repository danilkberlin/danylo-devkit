import type { Span } from "./scan";

export type RegexTokenKind =
  | "text"
  | "escape"
  | "class"
  | "set"
  | "any"
  | "anchor"
  | "quantifier"
  | "group"
  | "group-end"
  | "lookaround"
  | "backreference"
  | "alternation"
  | "unknown";

/** One part of a pattern, with what it means. */
export interface RegexToken extends Span {
  kind: RegexTokenKind;
  /** The part of the pattern: `pattern.slice(start, end)`. */
  text: string;
  description: string;
  /** How many groups it is in. A group's own start and end have the depth of its outside. */
  depth: number;
}

const CLASSES: Record<string, string> = {
  d: "a digit, 0–9",
  D: "any character except a digit",
  w: "a word character: a letter a–z or A–Z, a digit or “_”",
  W: "any character except a word character",
  s: "a whitespace character, such as a space, a tab or a line break",
  S: "any character except whitespace",
};

/** Shorter names, for lists of the characters in a set. */
const CLASS_NAMES: Record<string, string> = {
  d: "a digit",
  D: "a character that is not a digit",
  w: "a word character",
  W: "a character that is not a word character",
  s: "whitespace",
  S: "a character that is not whitespace",
};

const CONTROLS: Record<string, string> = {
  n: "a line break (LF)",
  r: "a carriage return (CR)",
  t: "a tab",
  f: "a form feed",
  v: "a vertical tab",
  "0": "the character NUL",
};

const QUANTIFIER = /(?:[*+?]|\{(\d+)(?:(,)(\d*))?\})(\??)/y;
const GROUP_START = /\((?:\?(?:(:)|(=)|(!)|(<=)|(<!)|<([^>(]*)>|([a-z]*)(?:-([a-z]*))?:))?/y;

/** Splits a pattern into its parts and says what each does. Works for invalid patterns too. */
export function explainRegex(pattern: string, flags: string): RegexToken[] {
  const unicode = flags.includes("u") || flags.includes("v");
  const tokens: RegexToken[] = [];
  /** The numbers of the open groups, `null` for groups that don't capture. */
  const open: (number | null)[] = [];
  let groupCount = 0;

  const add = (kind: RegexTokenKind, start: number, end: number, description: string) => {
    tokens.push({
      kind,
      start,
      end,
      text: pattern.slice(start, end),
      description,
      depth: open.length,
    });
  };

  for (let index = 0; index < pattern.length;) {
    const char = pattern[index] as string;
    QUANTIFIER.lastIndex = index;
    const quantifier = QUANTIFIER.exec(pattern);

    if (quantifier) {
      const [text, min, comma, max, lazy] = quantifier;
      add(
        "quantifier",
        index,
        index + text.length,
        describeQuantifier(text, min, comma, max, lazy),
      );
      index += text.length;
    } else if (char === "\\") {
      const end = escapeEnd(pattern, index, unicode);
      const { kind, description } = describeEscape(pattern.slice(index, end), flags, groupCount);
      add(kind, index, end, description);
      index = end;
    } else if (char === "[") {
      const end = setEnd(pattern, index, flags.includes("v"));
      add("set", index, end, describeSet(pattern.slice(index, end), unicode));
      index = end;
    } else if (char === "(") {
      GROUP_START.lastIndex = index;
      const match = GROUP_START.exec(pattern) as RegExpExecArray;
      const [text, nonCapturing, ahead, notAhead, behind, notBehind, name, on, off] = match;
      const end = index + text.length;
      if (text === "(" && pattern[index + 1] === "?") {
        add("unknown", index, index + 2, "A kind of group that JavaScript doesn't know.");
        open.push(null);
        index += 2;
        continue;
      }
      if (ahead ?? notAhead ?? behind ?? notBehind) {
        const what = ahead || notAhead ? "followed" : "preceded";
        const not = notAhead || notBehind ? "not " : "";
        add(
          "lookaround",
          index,
          end,
          `Checks that the position is ${not}${what} by what is in the group, without matching it (look${ahead || notAhead ? "ahead" : "behind"}).`,
        );
        open.push(null);
      } else if (nonCapturing) {
        add("group", index, end, "Starts a group that doesn't capture.");
        open.push(null);
      } else if (on !== undefined || off !== undefined) {
        const parts = [
          on && `turns on the flags “${on}”`,
          off && `turns off the flags “${off}”`,
        ].filter(Boolean);
        add("group", index, end, `Starts a group that ${parts.join(" and ")} inside it.`);
        open.push(null);
      } else {
        groupCount++;
        const label = name === undefined ? "" : ` “${name}”`;
        add(
          "group",
          index,
          end,
          `Starts group ${groupCount}${label}, which captures what it matches.`,
        );
        open.push(groupCount);
      }
      index = end;
    } else if (char === ")") {
      const number = open.pop();
      if (number === undefined) {
        add("unknown", index, index + 1, "A “)” without an opening “(”.");
      } else {
        add(
          "group-end",
          index,
          index + 1,
          number === null ? "Ends the group." : `Ends group ${number}.`,
        );
      }
      index++;
    } else if (char === "|") {
      add("alternation", index, index + 1, "Or: the part before it, or the part after it.");
      index++;
    } else if (char === "^" || char === "$") {
      const multiline = flags.includes("m");
      const where = char === "^" ? "start" : "end";
      add(
        "anchor",
        index,
        index + 1,
        multiline ? `The ${where} of a line.` : `The ${where} of the text.`,
      );
      index++;
    } else if (char === ".") {
      add(
        "any",
        index,
        index + 1,
        flags.includes("s") ? "Any character." : "Any character except a line break.",
      );
      index++;
    } else {
      // Neighbouring characters become one token, unless a quantifier repeats the last.
      let end = index + characterLength(pattern, index, unicode);
      while (end < pattern.length && !/[\\[\]().|^$*+?{]/.test(pattern[end] as string)) {
        const next = end + characterLength(pattern, end, unicode);
        if (/[*+?{]/.test(pattern[next] ?? "") && isQuantifier(pattern, next)) break;
        end = next;
      }
      const text = pattern.slice(index, end);
      add("text", index, end, `The text “${text}”${flags.includes("i") ? ", in any case" : ""}.`);
      index = end;
    }
  }
  return tokens;
}

function isQuantifier(pattern: string, index: number): boolean {
  QUANTIFIER.lastIndex = index;
  return QUANTIFIER.test(pattern);
}

function characterLength(pattern: string, index: number, unicode: boolean): number {
  return unicode && (pattern.codePointAt(index) ?? 0) > 0xffff ? 2 : 1;
}

function describeQuantifier(
  text: string,
  min?: string,
  comma?: string,
  max?: string,
  lazy?: string,
) {
  let times: string;
  if (text.startsWith("*")) times = "zero or more times";
  else if (text.startsWith("+")) times = "one or more times";
  else if (text.startsWith("?")) times = "zero or one time: it is optional";
  else if (!comma) times = `exactly ${min} ${min === "1" ? "time" : "times"}`;
  else if (max === "") times = `${min} or more times`;
  else times = `between ${min} and ${max} times`;
  const exact = text.startsWith("{") && !comma;
  const how = exact ? "" : lazy ? ", as few as possible (lazy)" : ", as many as possible";
  return `Repeats the part before it ${times}${how}.`;
}

/** The index after an escape such as `\d`, `\x41`, `\u{1F600}` or `\p{L}`. */
function escapeEnd(pattern: string, start: number, unicode: boolean): number {
  const rest = pattern.slice(start + 1);
  const forms = [
    /^x[\da-fA-F]{2}/,
    /^u[\da-fA-F]{4}/,
    ...(unicode ? [/^u\{[\da-fA-F]+\}/, /^[pP]\{[^}]*\}/] : []),
    /^c[a-zA-Z]/,
    /^k<[^>]*>/,
    /^[1-9]\d*/,
  ];
  for (const form of forms) {
    const match = form.exec(rest);
    if (match) return start + 1 + match[0].length;
  }
  return Math.min(pattern.length, start + 1 + characterLength(pattern, start + 1, unicode));
}

function describeEscape(
  text: string,
  flags: string,
  groupsBefore: number,
): { kind: RegexTokenKind; description: string } {
  const letter = text[1];
  if (letter === undefined)
    return { kind: "unknown", description: "A “\\” with nothing after it." };
  const known = CLASSES[letter];
  if (known) return { kind: "class", description: `${capitalize(known)}.` };
  if (letter === "b")
    return {
      kind: "anchor",
      description: "A word boundary: between a word character and another character.",
    };
  if (letter === "B")
    return { kind: "anchor", description: "A position that is not a word boundary." };
  const control = CONTROLS[letter];
  if (control && text.length === 2)
    return { kind: "escape", description: `${capitalize(control)}.` };
  if (/^\\[pP]\{/.test(text)) {
    const property = text.slice(3, -1);
    const not = letter === "P" ? "not " : "";
    return {
      kind: "class",
      description: `A character that does ${not}have the Unicode property “${property}”.`,
    };
  }
  if (/^\\(x|u)/.test(text) && text.length > 2) {
    const hex = text.replace(/^\\[xu]\{?|\}$/g, "");
    const char = String.fromCodePoint(Number.parseInt(hex, 16));
    return {
      kind: "escape",
      description: `The character U+${hex.toUpperCase().padStart(4, "0")}${/\P{C}/u.test(char) ? ` “${char}”` : ""}.`,
    };
  }
  if (/^\\c[a-zA-Z]$/.test(text))
    return {
      kind: "escape",
      description: `The control character Ctrl+${text[2]?.toUpperCase() ?? ""}.`,
    };
  if (text.startsWith("\\k<"))
    return {
      kind: "backreference",
      description: `The same text that group “${text.slice(3, -1)}” matched.`,
    };
  if (/^\\[1-9]/.test(text)) {
    const number = Number(text.slice(1));
    const unicode = flags.includes("u") || flags.includes("v");
    if (number > groupsBefore && !unicode) {
      return {
        kind: "backreference",
        description: `The same text that group ${number} matched, if the pattern has that group; otherwise an octal escape.`,
      };
    }
    return { kind: "backreference", description: `The same text that group ${number} matched.` };
  }
  return { kind: "escape", description: `The character “${text.slice(1)}” itself.` };
}

/** The index after a set such as `[a-z]`, or the end of the pattern if it never closes. */
function setEnd(pattern: string, start: number, nestable: boolean): number {
  let depth = 0;
  for (let index = start; index < pattern.length; index++) {
    const char = pattern[index];
    if (char === "\\") index++;
    else if (char === "[" && (nestable || index === start)) depth++;
    else if (char === "]" && --depth === 0) return index + 1;
  }
  return pattern.length;
}

/** Lists what a simple set such as `[^a-z\d_]` contains. Sets with set operations stay short. */
function describeSet(text: string, unicode: boolean): string {
  if (!text.endsWith("]") || text.length < 2) return "A “[” without a closing “]”.";
  const negated = text[1] === "^";
  const body = text.slice(negated ? 2 : 1, -1);
  if (body === "") return negated ? "Any character." : "Nothing: an empty set never matches.";
  if (/\[|&&|--/.test(body)) {
    return negated
      ? "Any character that is not in this set, which combines other sets."
      : "One character of this set, which combines other sets.";
  }

  const items: string[] = [];
  for (let index = 0; index < body.length;) {
    const [first, afterFirst] = readSetCharacter(body, index, unicode);
    if (body[afterFirst] === "-" && afterFirst + 1 < body.length && first.char !== null) {
      const [last, afterLast] = readSetCharacter(body, afterFirst + 1, unicode);
      if (last.char !== null) {
        items.push(`${first.char}–${last.char}`);
        index = afterLast;
        continue;
      }
    }
    items.push(first.char === null ? first.name : `“${first.char}”`);
    index = afterFirst;
  }
  const list = items.length > 1 ? `${items.slice(0, -1).join(", ")} or ${items.at(-1)}` : items[0];
  return negated ? `Any character except ${list}.` : `One character: ${list}.`;
}

/** One character of a set, or a class such as `\d` with its name. */
function readSetCharacter(
  body: string,
  index: number,
  unicode: boolean,
): [{ char: string | null; name: string }, number] {
  if (body[index] !== "\\") {
    const length = characterLength(body, index, unicode);
    return [{ char: body.slice(index, index + length), name: "" }, index + length];
  }
  const end = escapeEnd(body, index, unicode);
  const text = body.slice(index, end);
  const letter = text[1] ?? "";
  const known = CLASS_NAMES[letter];
  if (known) return [{ char: null, name: known }, end];
  if (/^\\[pP]\{/.test(text))
    return [{ char: null, name: `a character with “${text.slice(3, -1)}”` }, end];
  if (letter === "b") return [{ char: null, name: "a backspace" }, end];
  const control = CONTROLS[letter];
  if (control && text.length === 2) return [{ char: null, name: control }, end];
  if (/^\\[xu]/.test(text) && text.length > 2) {
    const hex = text.replace(/^\\[xu]\{?|\}$/g, "");
    return [{ char: String.fromCodePoint(Number.parseInt(hex, 16)), name: "" }, end];
  }
  return [{ char: text.slice(1), name: "" }, end];
}

const capitalize = (text: string) => `${text[0]?.toUpperCase() ?? ""}${text.slice(1)}`;
