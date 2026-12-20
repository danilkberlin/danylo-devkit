import { err, ok, positionAt, type Result, type ToolError } from "@devkit/core";

/**
 * - `component`: one part of a URL, like `encodeURIComponent`.
 * - `uri`: a whole URL, like `encodeURI`. Characters with a meaning, e.g. `/` and `?`, stay.
 * - `form`: `application/x-www-form-urlencoded`, where a space is `+`.
 */
export const URL_MODES = ["component", "uri", "form"] as const;
export type UrlMode = (typeof URL_MODES)[number];

export function encodeUrl(text: string, mode: UrlMode): Result<string> {
  const broken = /\p{Surrogate}/u.exec(text);
  if (broken) {
    return err({
      code: "broken-character",
      message: "The text contains half a character.",
      hint: "An emoji or another special character was cut in two. Remove it or type it again.",
      ...positionAt(text, broken.index),
    });
  }
  if (mode === "uri") return ok(encodeURI(text));
  const encoded = encodeURIComponent(text);
  if (mode === "component") return ok(encoded);
  return ok(
    encoded
      .replaceAll("%20", "+")
      .replace(/[!'()~]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`),
  );
}

/** How many bytes a UTF-8 character has, by its first one. Invalid first bytes count as 1. */
const utf8Length = (first: number) =>
  first >= 0xf0 ? 4 : first >= 0xe0 ? 3 : first >= 0xc0 ? 2 : 1;

/** The index in `%XX%XX…` of the first character that isn't UTF-8, or -1. */
function findInvalidUtf8(escapes: string): number {
  for (let index = 0; index < escapes.length;) {
    const length = 3 * utf8Length(Number.parseInt(escapes.slice(index + 1, index + 3), 16));
    try {
      decodeURIComponent(escapes.slice(index, index + length));
    } catch {
      return index;
    }
    index += length;
  }
  return -1;
}

/** The first mistake in percent-encoded text, or `null`. `index` counts from its start. */
export function findBadEscape(
  text: string,
): { index: number; error: Pick<ToolError, "code" | "message" | "hint"> } | null {
  const problems = [];

  const incomplete = /%(?![\da-f]{2})/i.exec(text);
  if (incomplete) {
    const found = text.slice(incomplete.index, incomplete.index + 3);
    problems.push({
      index: incomplete.index,
      error: {
        code: "bad-escape",
        message: `“${/^\S*/.exec(found)?.[0] ?? "%"}” is not a valid escape.`,
        hint: "“%” must be followed by two characters from 0 to 9 and A to F. Write a percent sign as %25.",
      },
    });
  }
  for (const match of text.matchAll(/(?:%[\da-f]{2})+/gi)) {
    const index = findInvalidUtf8(match[0]);
    if (index === -1) continue;
    problems.push({
      index: match.index + index,
      error: {
        code: "not-utf8",
        message: `“${match[0].slice(index, index + 3)}” doesn't stand for a UTF-8 character.`,
        hint: "A part is missing, or the text was encoded in another encoding, such as Latin-1.",
      },
    });
    break;
  }
  return problems.toSorted((a, b) => a.index - b.index)[0] ?? null;
}

export function decodeUrl(text: string, mode: UrlMode): Result<string> {
  const problem = findBadEscape(text);
  if (problem) return err({ ...problem.error, ...positionAt(text, problem.index) });
  if (mode === "uri") return ok(decodeURI(text));
  return ok(decodeURIComponent(mode === "form" ? text.replaceAll("+", " ") : text));
}
