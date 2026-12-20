import { check, directives, type HeaderCheck, type Headers, joined } from "./check";
import { describeSeconds } from "./security";

const KEY = "cache-control";

/** Who may store the response, for how long, and whether it fits together. */
export function cachingChecks(headers: Headers): HeaderCheck[] {
  const area = "caching";
  const checks: HeaderCheck[] = [];
  const add = (
    key: string,
    id: string,
    status: HeaderCheck["status"],
    title: string,
    detail: string,
  ) => {
    checks.push(check(headers, key, { id, area, status, title, detail }));
  };

  const value = joined(headers, KEY);
  const expires = joined(headers, "expires");
  const hasValidator = headers.has("etag") || headers.has("last-modified");
  const vary = joined(headers, "vary");

  if (value === null) {
    if (expires !== null) {
      const date = Date.parse(expires);
      add(
        "expires",
        "cache-policy",
        Number.isNaN(date) ? "warn" : "info",
        Number.isNaN(date)
          ? `Expires “${expires}” is not a valid date, so the response counts as out of date.`
          : "Only Expires says how long to keep the response.",
        "Cache-Control: max-age is clearer and takes precedence. Send it too.",
      );
    } else {
      add(
        KEY,
        "cache-policy",
        "warn",
        "Nothing says how long the response may be stored.",
        hasValidator
          ? "Browsers then guess a time from Last-Modified, often a tenth of its age. Say what you mean with Cache-Control."
          : "Browsers and caches decide for themselves. Send Cache-Control, such as “no-store” for private data or “max-age=3600” for files.",
      );
    }
  } else {
    const parts = directives(value);
    for (const name of ["max-age", "s-maxage"]) {
      const seconds = parts.get(name);
      if (seconds !== undefined && !/^\d+$/.test(seconds)) {
        add(
          KEY,
          "cache-syntax",
          "fail",
          `${name}=${seconds} is not a number of seconds.`,
          "Caches ignore it, or treat the response as out of date.",
        );
      }
    }
    add(KEY, "cache-policy", "info", describePolicy(parts), describeDetail(parts, hasValidator));

    if (parts.has("no-cache") && !parts.has("no-store") && !hasValidator) {
      add(
        KEY,
        "cache-validator",
        "warn",
        "The response must be checked again each time, but has no ETag or Last-Modified.",
        "Without them, the server can't answer 304 Not Modified, and the whole response is downloaded every time.",
      );
    }
    if (expires !== null && parts.has("max-age")) {
      add(
        "expires",
        "cache-expires",
        "info",
        "Both max-age and Expires are set: max-age counts.",
        "Expires is only needed for HTTP/1.0 caches.",
      );
    }
    const shared = parts.has("public") || parts.has("s-maxage");
    if (shared && headers.has("set-cookie")) {
      add(
        "set-cookie",
        "cache-cookie",
        "warn",
        "Shared caches may store this response, and it sets a cookie.",
        "A CDN could give the cookie of one user to others. Send Cache-Control: private, or set the cookie in another response.",
      );
    }
  }

  if (vary?.split(",").some((part) => part.trim() === "*")) {
    add(
      "vary",
      "cache-vary",
      "warn",
      "Vary: * makes the response impossible to reuse from a cache.",
      "List the request headers that change the response instead, such as Accept-Encoding.",
    );
  }
  if (value === null && joined(headers, "pragma")?.toLowerCase().includes("no-cache")) {
    add(
      "pragma",
      "cache-pragma",
      "warn",
      "Only Pragma: no-cache asks not to store the response.",
      "Pragma is from HTTP/1.0 and doesn't work for responses. Use Cache-Control: no-store or no-cache.",
    );
  }
  return checks;
}

function describePolicy(parts: Map<string, string>): string {
  if (parts.has("no-store")) return "The response is never stored.";
  const maxAge = Number(parts.get("max-age") ?? Number.NaN);
  const sMaxAge = Number(parts.get("s-maxage") ?? Number.NaN);
  const who = parts.has("private")
    ? "Only the browser may store it"
    : "Browsers and shared caches may store it";
  if (parts.has("no-cache")) return `${who}, but must check with the server before each use.`;
  const time = (seconds: number) =>
    seconds === 0
      ? "check with the server before each use"
      : `use it for ${describeSeconds(seconds)}`;
  if (!Number.isNaN(maxAge) && !Number.isNaN(sMaxAge) && !parts.has("private")) {
    return `Browsers may ${time(maxAge)}, shared caches may ${time(sMaxAge)}.`;
  }
  if (!Number.isNaN(maxAge)) return `${who}, and ${time(maxAge)}.`;
  if (!Number.isNaN(sMaxAge))
    return `Shared caches may ${time(sMaxAge)}; browsers decide for themselves.`;
  return `${who}, for a time that they choose.`;
}

function describeDetail(parts: Map<string, string>, hasValidator: boolean): string {
  const notes = [
    parts.has("immutable") &&
      "immutable: browsers don't check it again while it is fresh, even on reload.",
    parts.has("must-revalidate") &&
      "must-revalidate: once out of date, it must not be used without asking the server.",
    parts.has("stale-while-revalidate") &&
      "stale-while-revalidate: an out-of-date copy may be used while a new one is fetched.",
    hasValidator
      ? "ETag or Last-Modified lets the server answer 304 Not Modified."
      : "Without ETag or Last-Modified, an out-of-date copy has to be downloaded again in full.",
  ];
  return notes.filter(Boolean).join(" ");
}
