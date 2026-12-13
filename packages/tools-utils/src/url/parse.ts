import { err, ok, positionAt, type Result, type ToolError } from "@devkit/core";

import { findBadEscape } from "./percent";

export interface QueryParam {
  name: string;
  value: string;
  /** How it is written in the URL. Without it, name and value are encoded. */
  raw?: string;
}

export interface UrlInfo {
  /** Parts before the path. A relative URL has none of them. */
  scheme?: string;
  username?: string;
  password?: string;
  host?: string;
  port?: { number: string; isDefault: boolean };
  /** Decoded, if it can be decoded. */
  path: string;
  params: QueryParam[];
  /** Decoded, without the `#`. */
  fragment?: string;
}

const DEFAULT_PORTS: Readonly<Record<string, string>> = {
  "http:": "80",
  "https:": "443",
  "ws:": "80",
  "wss:": "443",
  "ftp:": "21",
};

const SCHEME = /^[a-z][a-z\d+.-]*:/i;
/** `example.com/…`, `localhost:3000`: a host that only misses the scheme. */
const HOST = /^(?:localhost|[^/?#:@\s.]+(?:\.[^/?#:@\s.]+)+)(?=[/?#]|:\d+(?:[/?#]|$)|$)/i;

/** Decodes what can be decoded. Problems are reported separately. */
function decodePart(text: string): string {
  return findBadEscape(text) ? text : decodeURIComponent(text);
}

/** Half an emoji can't be encoded: browsers put “�” in its place, too. */
function encodePart(text: string): string {
  return encodeURIComponent(text.replace(/\p{Surrogate}/gu, "\uFFFD"));
}

/** Cuts a URL into pieces without changing a character. */
function splitUrl(url: string): { base: string; query: string | null; fragment: string | null } {
  const hash = url.indexOf("#");
  const main = hash === -1 ? url : url.slice(0, hash);
  const mark = main.indexOf("?");
  return {
    base: mark === -1 ? main : main.slice(0, mark),
    query: mark === -1 ? null : main.slice(mark + 1),
    fragment: hash === -1 ? null : url.slice(hash + 1),
  };
}

function parseQuery(query: string): QueryParam[] {
  return query
    .split("&")
    .filter((raw) => raw !== "")
    .map((raw) => {
      const equals = raw.indexOf("=");
      const read = (text: string) => decodePart(text.replaceAll("+", " "));
      return {
        name: read(equals === -1 ? raw : raw.slice(0, equals)),
        value: equals === -1 ? "" : read(raw.slice(equals + 1)),
        raw,
      };
    });
}

/**
 * Splits a URL into its parts. Relative URLs and a missing `https://` are fine. Mistakes in
 * the percent-encoding are warnings, because the rest of the URL is still useful.
 */
export function parseUrl(text: string): Result<UrlInfo> {
  const url = text.trim();
  const start = text.indexOf(url);
  if (url === "") {
    return err({ code: "empty-url", message: "The URL is empty.", hint: "Paste a URL." });
  }

  const warnings: ToolError[] = [];
  const bad = findBadEscape(url);
  if (bad) {
    warnings.push({
      ...bad.error,
      ...positionAt(text, start + bad.index),
      severity: "warning",
    });
  }

  const { base, query, fragment } = splitUrl(url);
  const info: UrlInfo = {
    path: decodePart(base),
    params: parseQuery(query ?? ""),
    fragment: fragment === null ? undefined : decodePart(fragment),
  };

  const schemeless = HOST.test(url);
  if (!schemeless && !SCHEME.test(url)) return ok(info, warnings);
  if (schemeless) {
    warnings.push({
      code: "no-scheme",
      message: "The URL has no scheme.",
      hint: "It is read as if it started with https://.",
      severity: "info",
    });
  }

  let parsed: URL;
  try {
    parsed = new URL(schemeless ? `https://${url}` : url);
  } catch {
    return err({
      code: "invalid-url",
      message: "This is not a valid URL.",
      hint: "Check the host and the port. A URL looks like https://example.com/path?name=value.",
    });
  }
  const defaultPort = DEFAULT_PORTS[parsed.protocol];
  const port = parsed.port || defaultPort;
  return ok(
    {
      ...info,
      scheme: schemeless ? undefined : parsed.protocol.slice(0, -1),
      username: decodePart(parsed.username) || undefined,
      password: decodePart(parsed.password) || undefined,
      host: parsed.hostname || undefined,
      port: port ? { number: port, isDefault: port === defaultPort } : undefined,
      path: decodePart(parsed.pathname),
    },
    warnings,
  );
}

/**
 * Replaces the query of a URL and leaves the rest as it is. Parameters with `raw` are
 * written as they were; completely empty ones are left out.
 */
export function replaceQuery(text: string, params: readonly QueryParam[]): string {
  const { base, fragment } = splitUrl(text.trim());
  const query = params
    .filter(({ name, value, raw }) => raw !== undefined || name !== "" || value !== "")
    .map(({ name, value, raw }) => raw ?? `${encodePart(name)}=${encodePart(value)}`)
    .join("&");
  return `${base}${query && `?${query}`}${fragment === null ? "" : `#${fragment}`}`;
}
