import { findHeader, type HttpHeader, type HttpRequest } from "../model";

/** A header with all the values that the command gives it. */
export interface MergedHeader {
  name: string;
  value: string;
}

/**
 * Joins headers with the same name, which a map in code can hold only once: cookies with `; `,
 * others with `, `, as HTTP allows. Leaves out the `Content-Type` of a multipart body, because
 * the libraries add it with the boundary that they choose.
 */
export function mergeHeaders(request: HttpRequest): MergedHeader[] {
  const merged = new Map<string, { name: string; values: string[] }>();
  for (const { name, value } of request.headers) {
    const key = name.toLowerCase();
    if (key === "content-type" && request.body?.type === "multipart") continue;
    const entry = merged.get(key);
    if (entry) entry.values.push(value);
    else merged.set(key, { name, values: [value] });
  }
  return [...merged.values()].map(({ name, values }) => ({
    name,
    value: values.join(name.toLowerCase() === "cookie" ? "; " : ", "),
  }));
}

/** Numbers that a double can't hold exactly, such as long IDs, would change in code. */
const LONG_NUMBER = /(?<![\w."])-?\d{16,}/;

/**
 * The JSON of a text body with a JSON `Content-Type`, to write as a value of the language. `null`
 * if the body isn't JSON, or would change: then the code sends the text as it is.
 */
export function jsonBody(request: HttpRequest): { value: unknown } | null {
  const { body, headers } = request;
  if (body?.type !== "text") return null;
  if (!/\bjson\b/i.test(findHeader(headers, "content-type") ?? "")) return null;
  if (LONG_NUMBER.test(body.text) || /"__proto__"\s*:/.test(body.text)) return null;
  try {
    return { value: JSON.parse(body.text) as unknown };
  } catch {
    return null;
  }
}

/** The token of Basic authentication, as curl sends it. */
export function basicToken(user: string, password: string): string {
  const bytes = new TextEncoder().encode(`${user}:${password}`);
  return btoa(String.fromCharCode(...bytes));
}

/** Whether a text has only characters that `btoa` takes. */
export const isLatin1 = (text: string) => [...text].every((char) => char.charCodeAt(0) <= 0xff);

export const indent = (text: string, by: string) => text.replaceAll("\n", `\n${by}`);

/** For JavaScript and Python: a string in double quotes, which both read the same way. */
export const quoted = (text: string) => JSON.stringify(text);

export type { HttpHeader };

/** Replaces halves of emoji that have no other half with U+FFFD, as `toWellFormed` does. */
export const wellFormed = (text: string) =>
  text.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "\ufffd");
