import { describe, expect, it } from "vitest";

import { type ParsedHeaders, parseHeaders } from "../parse";
import type { CheckStatus } from "./check";
import { analyzeHeaders } from "./index";

function parse(text: string): ParsedHeaders {
  const result = parseHeaders(text);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/** The statuses of the checks with this id. */
const statuses = (text: string, id: string) =>
  analyzeHeaders(parse(text))
    .checks.filter((check) => check.id === id)
    .map(({ status }) => status);

/** Fixtures: the check, the headers and the status that the check must have. */
const FIXTURES: [id: string, headers: string, status: CheckStatus][] = [
  ["cors", "X-Other: 1", "info"],
  ["cors-origin", "Access-Control-Allow-Origin: https://app.example\nVary: Origin", "pass"],
  ["cors-origin", "Access-Control-Allow-Origin: *", "info"],
  ["cors-origin", "Access-Control-Allow-Origin: *\nAccess-Control-Allow-Credentials: true", "fail"],
  ["cors-origin", "Access-Control-Allow-Origin: null", "fail"],
  ["cors-origin", "Access-Control-Allow-Origin: https://a.example, https://b.example", "fail"],
  ["cors-vary", "Access-Control-Allow-Origin: https://app.example", "warn"],
  ["cache-policy", "Cache-Control: max-age=600", "info"],
  ["cache-policy", "Expires: Thu, 01 Dec 2033 16:00:00 GMT", "info"],
  ["cache-policy", "Expires: soon", "warn"],
  ["cache-policy", "Content-Type: text/html", "warn"],
  ["cache-syntax", "Cache-Control: max-age=ten", "fail"],
  ["cache-validator", "Cache-Control: no-cache", "warn"],
  ["cache-expires", "Cache-Control: max-age=60\nExpires: Thu, 01 Dec 2033 16:00:00 GMT", "info"],
  ["cache-vary", "Cache-Control: max-age=60\nVary: *", "warn"],
  ["cache-pragma", "Pragma: no-cache", "warn"],
];

describe("analyzeHeaders: CORS and caching", () => {
  it.each(FIXTURES)("%s is %s for “%s”", (id, headers, status) => {
    expect(statuses(headers, id)).toContain(status);
  });

  it("has a passing and a failing fixture for the origin", () => {
    const found = FIXTURES.filter(([id]) => id === "cors-origin").map(([, , status]) => status);
    expect(found).toEqual(expect.arrayContaining(["pass", "fail"]));
  });

  it("takes points for CORS mistakes", () => {
    const score = (text: string) => analyzeHeaders(parse(text)).score;
    expect(score("Access-Control-Allow-Origin: null")).toBeLessThan(
      score("Access-Control-Allow-Origin: *"),
    );
  });

  it("describes caching in words", () => {
    const title = (text: string) =>
      analyzeHeaders(parse(text)).checks.find(({ id }) => id === "cache-policy")?.title;
    expect(title("Cache-Control: no-store")).toBe("The response is never stored.");
    expect(title("Cache-Control: private, max-age=600")).toBe(
      "Only the browser may store it, and use it for 10 minutes.",
    );
    expect(title("Cache-Control: max-age=60, s-maxage=86400")).toBe(
      "Browsers may use it for 1 minute, shared caches may use it for 1 day.",
    );
    expect(title("Cache-Control: max-age=0")).toBe(
      "Browsers and shared caches may store it, and check with the server before each use.",
    );
    expect(title("Cache-Control: s-maxage=3600")).toBe(
      "Shared caches may use it for 1 hour; browsers decide for themselves.",
    );
    expect(title("Cache-Control: no-cache")).toBe(
      "Browsers and shared caches may store it, but must check with the server before each use.",
    );
    expect(title("Cache-Control: public")).toBe(
      "Browsers and shared caches may store it, for a time that they choose.",
    );
  });
});
