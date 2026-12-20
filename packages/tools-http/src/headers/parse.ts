import { err, ok, type Result, type ToolError } from "@devkit/core";

import { findHeaderInfo, type HeaderInfo } from "./knowledge";

/** One header line as it was pasted, after folded lines are joined. */
export interface RawHeader {
  /** As written. Names don't depend on case. */
  name: string;
  value: string;
  /** The line of the pasted text where the header starts, from 1. */
  line: number;
}

export interface StatusLine {
  /** Such as `HTTP/1.1` or `HTTP/2`. */
  version: string;
  code: number;
  /** Such as `Not Found`. HTTP/2 has none. */
  reason: string;
}

export interface ParsedHeaders {
  status: StatusLine | null;
  headers: RawHeader[];
}

/** All lines of one header, with what is known about it. */
export interface HeaderGroup {
  name: string;
  /** The name in lower case. */
  key: string;
  values: string[];
  lines: number[];
  info: HeaderInfo | null;
}

/** Longer texts are not a set of headers. */
export const MAX_HEADERS_LENGTH = 1_000_000;

// eslint-disable-next-line sonarjs/super-linear-regex -- runs on one line, anchored at both ends
const STATUS_LINE = /^(HTTP\/\d(?:\.\d)?) +(\d{3})(?: +(.*))?$/i;
/** A token, as RFC 9110 allows in names, and the pseudo-headers of HTTP/2 such as `:status`. */
const NAME = /^:?[!#$%&'*+\-.^`|~\w]+$/;

/**
 * Reads response headers as they are pasted: from the browser, from `curl -i` or `curl -v`, with
 * or without the status line. Joins folded lines, keeps repeated headers, and warns about lines
 * that are no header. Of several responses, such as a chain of redirects, reads the last one.
 */
export function parseHeaders(text: string): Result<ParsedHeaders> {
  if (text.length > MAX_HEADERS_LENGTH) {
    return err({
      code: "too-long",
      message: `The text is longer than ${MAX_HEADERS_LENGTH.toLocaleString("en")} characters.`,
      hint: "Paste only the headers, without the body.",
    });
  }
  const warnings: ToolError[] = [];
  const warn = (
    code: string,
    message: string,
    line: number,
    hint?: string,
    severity: ToolError["severity"] = "warning",
  ) => {
    warnings.push({ code, message, ...(hint && { hint }), severity, line, column: 1 });
  };

  const lines = readLines(text);
  // Each status line starts a new response.
  const starts = lines.flatMap(({ text: line }, i) => (STATUS_LINE.test(line.trim()) ? [i] : []));
  const from = starts.at(-1) ?? 0;
  if (starts.length > 1) {
    warn(
      "several-responses",
      `The text has ${starts.length} responses. Only the last one is read.`,
      (lines[from] as Line).number,
      "This happens with redirects, for example with “curl -L”.",
      "info",
    );
  }

  let status: StatusLine | null = null;
  const headers: RawHeader[] = [];
  for (const { text: line, number } of lines.slice(from)) {
    const trimmed = line.trim();
    if (trimmed === "") {
      // The body starts after the first empty line that follows headers.
      if (headers.length > 0) break;
      continue;
    }
    const match = STATUS_LINE.exec(trimmed);
    if (match && status === null && headers.length === 0) {
      const [, version = "", code = "", reason = ""] = match;
      status = { version: version.toUpperCase(), code: Number(code), reason };
      continue;
    }
    const last = headers.at(-1);
    if (/^[ \t]/.test(line) && last) {
      last.value = `${last.value} ${trimmed}`.trim();
      warn(
        "folded-line",
        `The value of “${last.name}” continues on this line. Such folded lines are obsolete; they are joined with a space.`,
        number,
        undefined,
        "info",
      );
      continue;
    }
    const colon = line.indexOf(":", line.startsWith(":") ? 1 : 0);
    const name = colon === -1 ? "" : line.slice(0, colon);
    if (colon === -1 || !NAME.test(name.trimEnd())) {
      warn(
        "invalid-line",
        `“${trimmed.slice(0, 40)}${trimmed.length > 40 ? "…" : ""}” is not a header.`,
        number,
        "A header is a name, a colon and a value, such as “Content-Type: text/html”.",
      );
      continue;
    }
    if (name !== name.trimEnd()) {
      warn(
        "space-before-colon",
        `“${name.trimEnd()}” has a space before its colon, which HTTP doesn't allow.`,
        number,
        "Servers must refuse such headers, and proxies must remove the space.",
      );
    }
    headers.push({ name: name.trimEnd(), value: line.slice(colon + 1).trim(), line: number });
  }

  if (headers.length === 0 && status === null) {
    return err({
      code: "no-headers",
      message: "The text has no headers.",
      hint: "Paste response headers, one per line, such as “Content-Type: text/html”.",
    });
  }

  for (const group of groupHeaders(headers)) {
    if (group.values.length > 1 && group.info?.repeat === "once") {
      const different = new Set(group.values).size > 1;
      warn(
        "repeated-header",
        `“${group.name}” is there ${group.values.length} times${different ? " with different values" : ""}, but should be there once.`,
        group.lines[1] as number,
        different ? "Clients may use either value, or refuse the response." : "Remove the copy.",
      );
    }
  }
  return ok({ status, headers }, warnings);
}

interface Line {
  text: string;
  number: number;
}

/**
 * The lines of the text. From the output of `curl -v`, only those of the response: they start
 * with `< `.
 */
function readLines(text: string): Line[] {
  const lines = text.split(/\r\n|\r|\n/).map((line, i) => ({ text: line, number: i + 1 }));
  const isVerbose =
    lines.some(({ text: line }) => /^< \S/.test(line)) &&
    lines.every(({ text: line }) => line === "" || /^[<>*{}] ?/.test(line));
  if (!isVerbose) return lines;
  return lines
    .filter(({ text: line }) => line.startsWith("<"))
    .map((line) => ({ ...line, text: line.text.replace(/^< ?/, "") }));
}

/** Puts the lines of each header together, in the order in which the headers first appear. */
export function groupHeaders(headers: readonly RawHeader[]): HeaderGroup[] {
  const groups = new Map<string, HeaderGroup>();
  for (const { name, value, line } of headers) {
    const key = name.toLowerCase();
    const group = groups.get(key);
    if (group) {
      group.values.push(value);
      group.lines.push(line);
    } else {
      groups.set(key, { name, key, values: [value], lines: [line], info: findHeaderInfo(key) });
    }
  }
  return [...groups.values()];
}
