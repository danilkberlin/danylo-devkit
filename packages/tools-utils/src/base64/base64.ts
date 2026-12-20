import { err, ok, positionAt, type Result } from "@devkit/core";

/** `url` is base64url without padding, for URLs, file names and tokens. */
export const BASE64_STYLES = ["standard", "url"] as const;
export type Base64Style = (typeof BASE64_STYLES)[number];

/** `String.fromCharCode` takes only so many arguments. Divisible by 3, so pieces fit together. */
const CHUNK_BYTES = 3 * 8192;

export function encodeBase64(bytes: Uint8Array, style: Base64Style = "standard"): string {
  const parts: string[] = [];
  for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
    parts.push(btoa(String.fromCharCode(...bytes.subarray(start, start + CHUNK_BYTES))));
  }
  const text = parts.join("");
  return style === "standard"
    ? text
    : // btoa() puts at most two `=` at the end.
      text.replaceAll("+", "-").replaceAll("/", "_").replace(/==?$/, "");
}

/** A URL that contains the data itself, e.g. for small images in CSS. */
export function toDataUrl(bytes: Uint8Array, mimeType: string): string {
  return `data:${mimeType};base64,${encodeBase64(bytes)}`;
}

export interface DecodedBase64 {
  bytes: Uint8Array<ArrayBuffer>;
  /** From the data URL, if the input was one that names it. */
  mimeType?: string;
}

const DATA_URL = /^\s*data:([^,]*),/i;

/**
 * Reads Base64 in the standard or the URL-safe alphabet, with or without padding and line
 * breaks, also as a data URL.
 */
export function decodeBase64(text: string): Result<DecodedBase64> {
  const fail = (code: string, index: number, message: string, hint: string) =>
    err({ code, message, hint, ...positionAt(text, index) });

  const prefix = DATA_URL.exec(text);
  const start = prefix?.[0].length ?? 0;
  const parameters = prefix?.[1]?.split(";").map((part) => part.trim()) ?? [];
  if (prefix && parameters.at(-1)?.toLowerCase() !== "base64") {
    return fail(
      "not-base64-url",
      text.search(/\S/),
      "This data URL doesn't contain Base64.",
      "Its content is percent-encoded. Decode it as a URL instead.",
    );
  }

  const invalid = /[^A-Za-z0-9+/\-_=\s]/gu;
  invalid.lastIndex = start;
  const found = invalid.exec(text);
  if (found) {
    return fail(
      "invalid-character",
      found.index,
      `“${found[0]}” is not allowed in Base64.`,
      "Base64 uses A to Z, a to z, 0 to 9, + and /, or - and _ in URLs.",
    );
  }

  const padding = text.indexOf("=", start);
  if (padding !== -1 && /[^=\s]/.test(text.slice(padding))) {
    return fail(
      "padding-inside",
      padding,
      "“=” is only allowed at the end.",
      "These may be several Base64 texts in a row. Decode them one by one.",
    );
  }
  const data = text
    .slice(start, padding === -1 ? undefined : padding)
    .replaceAll(/\s+/g, "")
    .replaceAll("-", "+")
    .replaceAll("_", "/");
  if (data.length % 4 === 1) {
    return fail(
      "incomplete",
      padding === -1 ? text.trimEnd().length : padding,
      "The end is missing: one character is left over.",
      "Copy the whole text again.",
    );
  }
  const equals = padding === -1 ? 0 : text.slice(padding).replaceAll(/\s+/g, "").length;
  const expected = (4 - (data.length % 4)) % 4;
  if (equals > 0 && equals !== expected) {
    return fail(
      "wrong-padding",
      padding,
      `The number of “=” at the end is wrong: ${equals} instead of ${expected}.`,
      "Correct it or remove every “=”. If a part of the text is missing, copy it again.",
    );
  }

  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const mimeType = parameters[0]?.includes("/") ? parameters[0].toLowerCase() : undefined;
  return ok({ bytes, mimeType });
}
