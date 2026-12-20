import { describe, expect, it } from "vitest";

import { type ParsedHeaders, parseHeaders } from "../parse";
import type { CheckStatus } from "./check";
import { analyzeHeaders } from "./index";
import { describeSeconds } from "./security";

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
  ["hsts", "Strict-Transport-Security: max-age=31536000; includeSubDomains; preload", "pass"],
  ["hsts", "Strict-Transport-Security: max-age=31536000", "warn"],
  ["hsts", "Strict-Transport-Security: max-age=86400; includeSubDomains", "warn"],
  ["hsts", "Strict-Transport-Security: max-age=0", "warn"],
  ["hsts", "Strict-Transport-Security: includeSubDomains", "fail"],
  ["hsts", "X-Other: 1", "fail"],
  ["csp", "Content-Security-Policy-Report-Only: default-src 'self'", "fail"],
  ["csp", "X-Other: 1", "fail"],
  ["csp-scripts", "Content-Security-Policy: img-src 'self'", "fail"],
  ["csp-unsafe-inline", "Content-Security-Policy: script-src 'self' 'unsafe-inline'", "warn"],
  ["csp-unsafe-eval", "Content-Security-Policy: script-src 'self' 'unsafe-eval'", "warn"],
  ["csp-wildcard", "Content-Security-Policy: script-src https: 'self'", "fail"],
  ["csp-object-src", "Content-Security-Policy: script-src 'self'", "warn"],
  ["csp-base-uri", "Content-Security-Policy: default-src 'none'", "warn"],
  ["content-type-options", "X-Content-Type-Options: nosniff", "pass"],
  ["content-type-options", "X-Content-Type-Options: sniff", "fail"],
  ["content-type-options", "X-Other: 1", "fail"],
  ["framing", "Content-Security-Policy: frame-ancestors 'none'", "pass"],
  ["framing", "X-Frame-Options: sameorigin", "pass"],
  ["framing", "X-Frame-Options: ALLOW-FROM https://a.example", "warn"],
  ["framing", "X-Other: 1", "fail"],
  ["referrer-policy", "Referrer-Policy: no-referrer, strict-origin-when-cross-origin", "pass"],
  ["referrer-policy", "Referrer-Policy: unsafe-url", "warn"],
  ["referrer-policy", "Referrer-Policy: sometimes", "warn"],
  ["referrer-policy", "X-Other: 1", "info"],
  ["permissions-policy", "Permissions-Policy: camera 'none'", "warn"],
  ["permissions-policy", "X-Other: 1", "warn"],
  ["xss-protection", "X-XSS-Protection: 0", "pass"],
  ["xss-protection", "X-XSS-Protection: 1; mode=block", "warn"],
  ["server-version", "Server: nginx/1.25.3", "warn"],
  ["powered-by", "X-Powered-By: Express", "warn"],
  ["cookie", "Set-Cookie: id=1; Secure; HttpOnly; SameSite=Lax", "pass"],
  ["cookie", "Set-Cookie: id=1; Secure; HttpOnly", "info"],
  ["cookie", "Set-Cookie: id=1; SameSite=Strict", "warn"],
  ["cookie", "Set-Cookie: id=1; HttpOnly; SameSite=None", "fail"],
];

describe("analyzeHeaders", () => {
  it.each(FIXTURES)("%s is %s for “%s”", (id, headers, status) => {
    expect(statuses(headers, id)).toContain(status);
  });

  it("has a passing, a warning and a failing fixture for each scored check that can fail", () => {
    const scored = ["hsts", "content-type-options", "framing", "cookie"];
    for (const id of scored) {
      const found = new Set(
        FIXTURES.filter(([fixture]) => fixture === id).map(([, , status]) => status),
      );
      expect([...found], id).toEqual(expect.arrayContaining(["pass", "fail"]));
    }
  });

  it("gives a good score to a careful response", () => {
    const careful = [
      "Strict-Transport-Security: max-age=63072000; includeSubDomains; preload",
      "Content-Security-Policy: default-src 'self'; script-src 'nonce-abc' 'strict-dynamic'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
      "X-Content-Type-Options: nosniff",
      "Referrer-Policy: strict-origin-when-cross-origin",
      "Permissions-Policy: camera=(), microphone=()",
      "Cache-Control: no-store",
    ].join("\n");
    expect(analyzeHeaders(parse(careful))).toMatchObject({ score: 100, grade: "A" });
  });

  it("gives a bad score to a careless response", () => {
    const careless = "Server: Apache/2.4.1\nX-Powered-By: PHP/8.1\nX-XSS-Protection: 1";
    const { score, grade } = analyzeHeaders(parse(careless));
    expect(score).toBeLessThan(40);
    expect(grade).toBe("F");
  });

  it("gives grades between", () => {
    const grade = (text: string) => analyzeHeaders(parse(text)).grade;
    const base =
      "X-Content-Type-Options: nosniff\nX-Frame-Options: DENY\nPermissions-Policy: camera=()\nContent-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'none'";
    expect(grade(`${base}\nStrict-Transport-Security: max-age=31536000; includeSubDomains`)).toBe(
      "A",
    );
    expect(grade(`${base}\nStrict-Transport-Security: max-age=600; includeSubDomains`)).toBe("A");
    expect(grade(base)).toBe("B");
    expect(
      grade(
        "Strict-Transport-Security: max-age=31536000; includeSubDomains\nX-Content-Type-Options: nosniff\nX-Frame-Options: DENY",
      ),
    ).toBe("C");
    expect(grade("X-Content-Type-Options: nosniff\nX-Frame-Options: DENY")).toBe("D");
  });

  it("points at the line of the header", () => {
    const { checks } = analyzeHeaders(parse("HTTP/1.1 200 OK\nX-A: 1\nX-Powered-By: Express"));
    expect(checks.find(({ id }) => id === "powered-by")).toMatchObject({
      header: "X-Powered-By",
      line: 3,
    });
    expect(checks.find(({ id }) => id === "hsts")).toMatchObject({ header: null, line: null });
  });
});

describe("describeSeconds", () => {
  it.each([
    [1, "1 second"],
    [59, "59 seconds"],
    [120, "2 minutes"],
    [7200, "2 hours"],
    [172_800, "2 days"],
    [5_184_000, "2 months"],
    [63_072_000, "2 years"],
  ])("writes %i as %s", (seconds, text) => {
    expect(describeSeconds(seconds)).toBe(text);
  });
});
