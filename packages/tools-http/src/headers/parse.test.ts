import { describe, expect, it } from "vitest";

import { groupHeaders, MAX_HEADERS_LENGTH, type ParsedHeaders, parseHeaders } from "./parse";

function parse(text: string): ParsedHeaders {
  const result = parseHeaders(text);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const codes = (text: string) => {
  const result = parseHeaders(text);
  return result.ok ? result.warnings.map(({ code }) => code) : [result.error.code];
};

describe("parseHeaders", () => {
  it("reads the status line and the headers", () => {
    expect(
      parseHeaders(
        "HTTP/1.1 404 Not Found\r\nContent-Type: text/html; charset=utf-8\r\nX-Id:  42  \r\n",
      ),
    ).toEqual({
      ok: true,
      value: {
        status: { version: "HTTP/1.1", code: 404, reason: "Not Found" },
        headers: [
          { name: "Content-Type", value: "text/html; charset=utf-8", line: 2 },
          { name: "X-Id", value: "42", line: 3 },
        ],
      },
      warnings: [],
    });
  });

  it("reads HTTP/2 without a reason, and headers without a status line", () => {
    expect(parse("HTTP/2 200\ncontent-type: text/plain").status).toEqual({
      version: "HTTP/2",
      code: 200,
      reason: "",
    });
    expect(parse("content-type: text/plain").status).toBeNull();
  });

  it("keeps a colon in the value", () => {
    expect(parse("Location: https://example.com:8443/a").headers[0]?.value).toBe(
      "https://example.com:8443/a",
    );
  });

  it("reads the pseudo-headers that browsers show for HTTP/2", () => {
    expect(
      parse(":status: 200\ndate: Sun, 20 Dec 2026 10:00:00 GMT").headers.map(({ name }) => name),
    ).toEqual([":status", "date"]);
  });

  it("joins folded lines with a space", () => {
    const result = parseHeaders("X-Long: first\n  second\n\tthird\nX-Next: 1");
    expect(result).toMatchObject({
      ok: true,
      value: { headers: [{ name: "X-Long", value: "first second third" }, { name: "X-Next" }] },
      warnings: [
        { code: "folded-line", line: 2, severity: "info" },
        { code: "folded-line", line: 3 },
      ],
    });
  });

  it("keeps repeated headers in order", () => {
    const { headers } = parse("Set-Cookie: a=1\nVary: Accept\nset-cookie: b=2\nVary: Origin");
    expect(headers.map(({ name, value }) => `${name}=${value}`)).toEqual([
      "Set-Cookie=a=1",
      "Vary=Accept",
      "set-cookie=b=2",
      "Vary=Origin",
    ]);
  });

  it("warns about headers that must be there once", () => {
    expect(parseHeaders("Content-Type: text/html\nContent-Type: application/json")).toMatchObject({
      ok: true,
      warnings: [
        {
          code: "repeated-header",
          message:
            "“Content-Type” is there 2 times with different values, but should be there once.",
          line: 2,
        },
      ],
    });
    expect(codes("Content-Length: 3\ncontent-length: 3")).toEqual(["repeated-header"]);
    expect(codes("Set-Cookie: a=1\nSet-Cookie: b=2\nVary: a\nVary: b")).toEqual([]);
  });

  it("warns about lines that are no header", () => {
    expect(parseHeaders("Content-Type: text/html\nthis is not a header\nX-A: 1")).toMatchObject({
      ok: true,
      value: { headers: [{ name: "Content-Type" }, { name: "X-A" }] },
      warnings: [
        { code: "invalid-line", line: 2, message: "“this is not a header” is not a header." },
      ],
    });
    expect(codes("Bad Name: 1\nX-A: 1")).toEqual(["invalid-line"]);
  });

  it("warns about a space before the colon", () => {
    expect(parseHeaders("Content-Type : text/html")).toMatchObject({
      ok: true,
      value: { headers: [{ name: "Content-Type", value: "text/html" }] },
      warnings: [{ code: "space-before-colon" }],
    });
  });

  it("stops at the body", () => {
    expect(
      parse("HTTP/1.1 200 OK\nContent-Type: text/plain\n\nBody: not a header").headers,
    ).toHaveLength(1);
  });

  it("skips empty lines before the headers", () => {
    expect(parse("\n\nHTTP/1.1 200 OK\nA: 1").headers).toHaveLength(1);
  });

  it("reads the last of several responses", () => {
    const result = parseHeaders(
      "HTTP/1.1 301 Moved Permanently\nLocation: https://a.example/\n\nHTTP/2 200\ncontent-type: text/html",
    );
    expect(result).toMatchObject({
      ok: true,
      value: { status: { code: 200 }, headers: [{ name: "content-type", line: 5 }] },
      warnings: [{ code: "several-responses", line: 4, severity: "info" }],
    });
  });

  it("reads the response from the output of curl -v", () => {
    const output = [
      "*   Trying 93.184.215.14:443...",
      "> GET / HTTP/2",
      "> Host: example.com",
      ">",
      "< HTTP/2 200",
      "< content-type: text/html",
      "< cache-control: max-age=600",
      "<",
      "{ [1256 bytes data]",
    ].join("\n");
    expect(parse(output)).toEqual({
      status: { version: "HTTP/2", code: 200, reason: "" },
      headers: [
        { name: "content-type", value: "text/html", line: 6 },
        { name: "cache-control", value: "max-age=600", line: 7 },
      ],
    });
  });

  it("fails without headers", () => {
    expect(parseHeaders("")).toMatchObject({ ok: false, error: { code: "no-headers" } });
    expect(parseHeaders("just text")).toMatchObject({ ok: false, error: { code: "no-headers" } });
  });

  it("refuses very long texts", () => {
    expect(parseHeaders("a".repeat(MAX_HEADERS_LENGTH + 1))).toMatchObject({
      ok: false,
      error: { code: "too-long" },
    });
  });
});

describe("groupHeaders", () => {
  it("puts the lines of each header together, with what is known about it", () => {
    const { headers } = parse("Vary: Accept\nX-Custom: 1\nvary: Origin");
    expect(groupHeaders(headers)).toMatchObject([
      {
        name: "Vary",
        key: "vary",
        values: ["Accept", "Origin"],
        lines: [1, 3],
        info: { category: "caching" },
      },
      { name: "X-Custom", key: "x-custom", values: ["1"], lines: [2], info: null },
    ]);
  });
});
