import type { HeaderGroup } from "../parse";

export type CheckStatus = "pass" | "warn" | "fail" | "info";
export type CheckArea = "security" | "cors" | "caching";

/** The result of one check. */
export interface HeaderCheck {
  /** Stable kebab-case identifier, such as `csp-unsafe-inline`. */
  id: string;
  area: CheckArea;
  status: CheckStatus;
  /** What was found, in one sentence. */
  title: string;
  /** Why it matters, and what to do. */
  detail: string;
  /** The header that the check is about, as written; `null` if it is missing. */
  header: string | null;
  /** The line of that header in the pasted text. */
  line: number | null;
  /** Points that this result takes from the score. */
  penalty: number;
}

/** The headers of a response by their name in lower case. */
export type Headers = ReadonlyMap<string, HeaderGroup>;

/** Makes a check about a header, which may be missing. */
export function check(
  headers: Headers,
  key: string,
  fields: Omit<HeaderCheck, "header" | "line" | "penalty"> & { penalty?: number },
): HeaderCheck {
  const group = headers.get(key);
  return {
    penalty: 0,
    ...fields,
    header: group?.name ?? null,
    line: group?.lines[0] ?? null,
  };
}

/** The values of a header as one list, as HTTP joins repeated lines. */
export const joined = (headers: Headers, key: string): string | null =>
  headers.get(key)?.values.join(", ") ?? null;

/** Splits `a=1, b, c="x, y"` into directives. Names are in lower case. */
export function directives(value: string, separator = ","): Map<string, string> {
  const result = new Map<string, string>();
  for (const part of value.match(new RegExp(`(?:[^${separator}"]|"[^"]*")+`, "g")) ?? []) {
    const [name = "", ...rest] = part.split("=");
    const key = name.trim().toLowerCase();
    if (key === "" || result.has(key)) continue;
    result.set(
      key,
      rest
        .join("=")
        .trim()
        .replace(/^"(.*)"$/, "$1"),
    );
  }
  return result;
}
