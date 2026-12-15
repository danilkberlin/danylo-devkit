import { err, ok, positionAt, type Result, type ToolError } from "@devkit/core";

import { compileRegex } from "./compile";
import { scanPattern, type Span } from "./scan";

export interface RegexRequest {
  pattern: string;
  /** Some of `REGEX_FLAGS`, in any order. */
  flags: string;
  text: string;
  /** How many matches and parts to return at most. All are counted. 10,000 by default. */
  limit?: number;
}

export interface ReplaceRequest extends RegexRequest {
  /** As in `String.replace`: `$1`, `$<name>` and `$&` have a meaning. */
  replacement: string;
}

/**
 * Where a match is. The text of it is `text.slice(start, end)`: it isn't here, because groups can
 * overlap, and many long copies would be slow to send from a worker.
 */
export interface RegexMatch extends Span {
  /** In the order of `RegexMatches.groups`. `null` if the group took no part in the match. */
  groups: (Span | null)[];
}

export interface RegexMatches {
  /** The names of the groups. `null` for a group that only has a number. */
  groups: (string | null)[];
  matches: RegexMatch[];
  /** Larger than the number of `matches` if there are more than the limit. */
  total: number;
}

export interface Replaced extends RegexMatches {
  output: string;
}

export interface SplitPart {
  /** `null` for a group that took no part in the match. */
  text: string | null;
  /** The number of the group, from 1. `null` for the text between the matches. */
  group: number | null;
}

export interface Split extends RegexMatches {
  parts: SplitPart[];
  totalParts: number;
}

const DEFAULT_LIMIT = 10_000;
/** Replacements such as `$'` can make a text a thousand times longer. */
const MAX_OUTPUT = 50_000_000;

/** Finds the matches: all with the flag `g`, otherwise the first. */
export function matchRegex(request: RegexRequest): Result<RegexMatches> {
  return run(request, (regex) => findMatches(regex, request));
}

/** Does `text.replace(regex, replacement)`, and finds what it replaces. */
export function replaceRegex(request: ReplaceRequest): Result<Replaced> {
  const { pattern, flags, text, replacement } = request;
  return run(request, (regex) => {
    const found = findMatches(regex, request);
    if (!found.ok) return found;

    regex.lastIndex = 0;
    const output = text.replace(regex, replacement);
    if (output.length > MAX_OUTPUT) return tooLong();
    const { groups } = scanPattern(pattern, flags);
    return ok({ ...found.value, output }, [
      ...found.warnings,
      ...checkReplacement(replacement, groups),
    ]);
  });
}

/**
 * Does `text.split(regex)`, and finds the matches between the parts. As in JavaScript, the flags
 * `g` and `y` make no difference, and the groups of a match are parts too.
 */
export function splitRegex(request: RegexRequest): Result<Split> {
  const { flags, text, limit = DEFAULT_LIMIT } = request;
  return run({ ...request, flags: `${flags.replace(/[gy]/g, "")}g` }, (regex) => {
    let previousEnd = 0;
    const found = findMatches(regex, request, ({ start, end }) => {
      // `split` ignores empty matches at the edges of a part.
      const isSeparator = text === "" || (start < text.length && end > previousEnd);
      if (isSeparator) previousEnd = end;
      return isSeparator;
    });
    if (!found.ok) return found;

    const step = found.value.groups.length + 1;
    // The types don't say that groups can be missing.
    const parts = text.split(regex) as (string | undefined)[];
    return ok(
      {
        ...found.value,
        parts: parts
          .slice(0, limit)
          .map((part, i) => ({ text: part ?? null, group: i % step || null })),
        totalParts: parts.length,
      },
      found.warnings,
    );
  });
}

/** For `exposeTasks` of `@devkit/worker`. Stop them with a timeout, see `explainTimeout`. */
export const regexTasks = { match: matchRegex, replace: replaceRegex, split: splitRegex };

function run<T>({ pattern, flags }: RegexRequest, work: (regex: RegExp) => Result<T>): Result<T> {
  const compiled = compileRegex(pattern, flags);
  if (!compiled.ok) return compiled;
  try {
    return work(compiled.value);
  } catch (error) {
    // Engines have limits for strings, and for what they remember while they search.
    if (error instanceof RangeError && /string length/i.test(error.message)) return tooLong();
    return err({
      code: "engine-limit",
      message: `The browser can't run this pattern: ${error instanceof Error ? error.message : String(error)}.`,
      hint: "Use a shorter text, fewer groups or smaller numbers in “{…}”.",
    });
  }
}

function findMatches(
  regex: RegExp,
  { pattern, text, limit = DEFAULT_LIMIT }: RegexRequest,
  isWanted: (match: Span) => boolean = () => true,
): Result<RegexMatches> {
  const { flags } = regex;
  // The flag `d` gives the positions of the groups.
  const finder = new RegExp(pattern, flags.includes("d") ? flags : `${flags}d`);
  const first = () => {
    const match = finder.exec(text);
    return match ? [match] : [];
  };

  const matches: RegexMatch[] = [];
  let total = 0;
  let brokenAt: number | null = null;
  for (const { index, 0: matched, indices } of regex.global ? text.matchAll(finder) : first()) {
    const span = { start: index, end: index + matched.length };
    if (!isWanted(span)) continue;
    total++;
    if (splitsCharacter(text, span.start)) brokenAt ??= span.start;
    if (splitsCharacter(text, span.end)) brokenAt ??= span.end;
    if (matches.length < limit) {
      const groups = indices?.slice(1) as ([number, number] | undefined)[];
      matches.push({
        ...span,
        groups: groups.map((group) => (group ? { start: group[0], end: group[1] } : null)),
      });
    }
  }

  const { groups } = scanPattern(pattern, flags);
  return ok({ groups, matches, total }, brokenAt === null ? [] : [halfCharacter(text, brokenAt)]);
}

/** Whether an index is in the middle of a character with two code units, such as an emoji. */
const splitsCharacter = (text: string, index: number) =>
  index > 0 && (text.codePointAt(index - 1) ?? 0) > 0xffff;

const halfCharacter = (text: string, index: number): ToolError => ({
  code: "half-character",
  message: "A match starts or ends in the middle of a character, such as an emoji.",
  hint: "Add the flag “u” or “v”, so that the pattern sees whole characters.",
  severity: "warning",
  ...positionAt(text, index - 1),
});

const tooLong = () =>
  err({
    code: "result-too-long",
    message: "The result is too long.",
    hint: "Use a shorter text, or a replacement without “$`” and “$'”: they insert the whole rest of the text each time.",
  });

/** Warns about references to groups that don't exist. JavaScript has no error for them. */
function checkReplacement(replacement: string, groups: readonly (string | null)[]): ToolError[] {
  const hasNames = groups.some((name) => name !== null);
  const warnings: ToolError[] = [];
  const warn = (index: number, code: string, message: string, hint: string) => {
    warnings.push({ code, message, hint, severity: "warning", ...positionAt(replacement, index) });
  };

  for (const match of replacement.matchAll(/\$(?:[$&`']|(\d\d?)|<([^>]*)>)/g)) {
    const [reference, digits, name] = match;
    if (digits !== undefined) {
      // `$12` is group 1 and the text "2" if there are fewer than 12 groups.
      const isKnown = [digits, digits[0]].some(
        (number) => Number(number) > 0 && Number(number) <= groups.length,
      );
      if (isKnown) continue;
      const isZero = Number(digits) === 0;
      warn(
        match.index,
        "unknown-group",
        `The pattern has no group ${Number(digits)}, so “${reference}” stays as it is.`,
        isZero ? "Use “$&” for the whole match." : "Groups are counted from 1, by their “(”.",
      );
    } else if (name !== undefined && !groups.includes(name)) {
      warn(
        match.index,
        "unknown-group",
        `The pattern has no group “${name}”, so “${reference}” ${hasNames ? "inserts nothing" : "stays as it is"}.`,
        "Name a group with “(?<name>…)”.",
      );
    }
  }
  return warnings;
}
