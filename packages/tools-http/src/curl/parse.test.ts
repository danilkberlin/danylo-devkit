import { describe, expect, it } from "vitest";

import type { ToolError } from "@devkit/core";

import { findHeader, type HttpRequest } from "./model";
import { parseCurl } from "./parse";

function parse(command: string): HttpRequest {
  const result = parseCurl(command);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const codes = (command: string) => {
  const result = parseCurl(command);
  return result.ok ? result.warnings.map(({ code }) => code) : [result.error.code];
};

const warningsOf = (command: string): ToolError[] => {
  const result = parseCurl(command);
  return result.ok ? result.warnings : [];
};

describe("parseCurl: commands from browsers", () => {
  it("reads Chrome's “Copy as cURL (bash)”", () => {
    const command = String.raw`curl 'https://api.example.com/v1/orders?page=2' \
  -H 'accept: application/json, text/plain, */*' \
  -H 'accept-language: de-DE,de;q=0.9,en;q=0.8' \
  -b 'session=abc123; theme=dark' \
  -H 'content-type: application/json' \
  -H 'origin: https://app.example.com' \
  -H 'user-agent: Mozilla/5.0 (X11; Linux x86_64)' \
  --data-raw $'{"note":"it\'s here","qty":2}'`;
    expect(parseCurl(command)).toEqual({
      ok: true,
      value: {
        method: "POST",
        url: "https://api.example.com/v1/orders?page=2",
        headers: [
          { name: "accept", value: "application/json, text/plain, */*" },
          { name: "accept-language", value: "de-DE,de;q=0.9,en;q=0.8" },
          { name: "Cookie", value: "session=abc123; theme=dark" },
          { name: "content-type", value: "application/json" },
          { name: "origin", value: "https://app.example.com" },
          { name: "user-agent", value: "Mozilla/5.0 (X11; Linux x86_64)" },
        ],
        body: { type: "text", text: `{"note":"it's here","qty":2}` },
        auth: null,
        followRedirects: false,
        insecure: false,
        compressed: false,
      },
      warnings: [],
    });
  });

  it("reads Chrome's GET with --compressed", () => {
    const request = parse(`curl 'https://example.com/' -H 'accept: text/html' --compressed`);
    expect(request).toMatchObject({ method: "GET", body: null, compressed: true });
  });

  it("reads Firefox's “Copy as cURL”", () => {
    const command = `curl 'https://example.com/api/login' -X POST -H 'User-Agent: Mozilla/5.0 (X11; rv:146.0) Gecko/20100101 Firefox/146.0' -H 'Accept: */*' -H 'Content-Type: application/x-www-form-urlencoded; charset=UTF-8' -H 'Connection: keep-alive' --data-raw 'user=ada&remember=1'`;
    expect(parse(command)).toMatchObject({
      method: "POST",
      url: "https://example.com/api/login",
      body: { type: "text", text: "user=ada&remember=1" },
    });
    expect(parse(command).headers).toHaveLength(4);
  });

  it("reads Chrome's “Copy as cURL (cmd)”", () => {
    const command =
      'curl ^"https://example.com/a?x=1^&y=2^" ^\r\n  -H ^"accept: */*^" ^\r\n  --data-raw ^"^{^\\^"a^\\^":1^}^"';
    expect(parse(command)).toMatchObject({
      method: "POST",
      url: "https://example.com/a?x=1&y=2",
      headers: [{ name: "accept", value: "*/*" }, { name: "Content-Type" }],
      body: { type: "text", text: '{"a":1}' },
    });
  });
});

describe("parseCurl: method", () => {
  it.each([
    ["curl https://a.example", "GET"],
    ["curl -d x https://a.example", "POST"],
    ["curl -X put https://a.example", "PUT"],
    ["curl -XDELETE https://a.example", "DELETE"],
    ["curl --request PATCH -d x https://a.example", "PATCH"],
    ["curl -I https://a.example", "HEAD"],
    ["curl --head https://a.example", "HEAD"],
    ["curl -G -d q=1 https://a.example", "GET"],
    ["curl -F a=b https://a.example", "POST"],
  ])("%s is a %s", (command, method) => {
    expect(parse(command).method).toBe(method);
  });

  it("warns about a GET with a body", () => {
    expect(codes("curl -X GET -d a=1 https://a.example")).toEqual(["get-with-body"]);
  });
});

describe("parseCurl: URL", () => {
  it("adds http:// like curl when there is no scheme", () => {
    expect(parse("curl example.com/a").url).toBe("http://example.com/a");
  });

  it("takes the URL from --url, wherever it is", () => {
    expect(parse("curl -s --url https://a.example/x").url).toBe("https://a.example/x");
  });

  it("uses the first URL and warns about the others", () => {
    const result = parseCurl("curl https://a.example https://b.example");
    expect(result).toMatchObject({
      ok: true,
      value: { url: "https://a.example" },
      warnings: [{ code: "extra-url", line: 1, column: 24 }],
    });
  });

  it("reads everything after -- as a URL", () => {
    expect(parse("curl -- -weird.example").url).toBe("http://-weird.example");
  });

  it("warns about URL globbing unless -g is there", () => {
    expect(codes("curl 'https://a.example/[1-3]'")).toEqual(["url-glob"]);
    expect(codes("curl -g 'https://a.example/[1-3]'")).toEqual([]);
  });

  it("fails without a URL", () => {
    expect(parseCurl("curl -s")).toMatchObject({ ok: false, error: { code: "no-url" } });
  });
});

describe("parseCurl: headers", () => {
  it("keeps the order and the spelling of the names", () => {
    expect(parse("curl -H 'X-A: 1' -H 'x-b:2' https://a.example").headers).toEqual([
      { name: "X-A", value: "1" },
      { name: "x-b", value: "2" },
    ]);
  });

  it("sends a header without a value for “Name;”", () => {
    expect(parse("curl -H 'X-Empty;' https://a.example").headers).toEqual([
      { name: "X-Empty", value: "" },
    ]);
  });

  it("removes a header that curl would add for “Name:”", () => {
    const request = parse("curl -H 'Content-Type:' -d a=1 https://a.example");
    expect(findHeader(request.headers, "content-type")).toBeNull();
  });

  it("keeps a colon in the value", () => {
    expect(
      parse("curl -H 'Referer: https://a.example/x' https://a.example").headers[0]?.value,
    ).toBe("https://a.example/x");
  });

  it("turns -A, -e, -b, -r and --oauth2-bearer into headers", () => {
    const request = parse(
      "curl -A 'bot/1' -e 'https://r.example' -b 'a=1' -r 0-99 --oauth2-bearer tok https://a.example",
    );
    expect(request.headers).toEqual([
      { name: "User-Agent", value: "bot/1" },
      { name: "Referer", value: "https://r.example" },
      { name: "Cookie", value: "a=1" },
      { name: "Range", value: "bytes=0-99" },
      { name: "Authorization", value: "Bearer tok" },
    ]);
  });

  it("warns about headers it can't read", () => {
    expect(codes("curl -H 'nonsense' https://a.example")).toEqual(["invalid-header"]);
    expect(codes("curl -H @headers.txt https://a.example")).toEqual(["header-file"]);
    expect(codes("curl -b cookies.txt https://a.example")).toEqual(["cookie-file"]);
  });

  it("finds headers in any case, the last one winning", () => {
    expect(
      findHeader(
        [
          { name: "A", value: "1" },
          { name: "a", value: "2" },
        ],
        "A",
      ),
    ).toBe("2");
  });
});

describe("parseCurl: body", () => {
  it("joins several -d with & and adds the form Content-Type", () => {
    const request = parse("curl -d a=1 --data b=2 --data-ascii c=3 https://a.example");
    expect(request.body).toEqual({ type: "text", text: "a=1&b=2&c=3" });
    expect(request.headers).toEqual([
      { name: "Content-Type", value: "application/x-www-form-urlencoded" },
    ]);
  });

  it("keeps a Content-Type that the command sets", () => {
    const request = parse("curl -H 'content-type: text/plain' -d hi https://a.example");
    expect(request.headers).toEqual([{ name: "content-type", value: "text/plain" }]);
  });

  it("reads --json with its two headers", () => {
    const request = parse(`curl --json '{"a":1}' https://a.example`);
    expect(request).toMatchObject({ method: "POST", body: { type: "text", text: '{"a":1}' } });
    expect(request.headers).toEqual([
      { name: "Content-Type", value: "application/json" },
      { name: "Accept", value: "application/json" },
    ]);
  });

  it("reads a body from a file", () => {
    expect(parse("curl --data-binary @data.json https://a.example").body).toEqual({
      type: "file",
      path: "data.json",
    });
    expect(parse("curl -d @form.txt https://a.example").body).toEqual({
      type: "file",
      path: "form.txt",
    });
  });

  it("never reads a file with --data-raw", () => {
    expect(parse("curl --data-raw @me https://a.example").body).toEqual({
      type: "text",
      text: "@me",
    });
  });

  it("warns when a file is only a part of the body", () => {
    expect(codes("curl -d a=1 -d @b.txt https://a.example")).toEqual(["data-file"]);
  });

  it("encodes --data-urlencode in all its forms", () => {
    const request = parse(
      "curl --data-urlencode 'q=a b&c' --data-urlencode '=x y' --data-urlencode 'é' https://a.example",
    );
    expect(request.body).toEqual({ type: "text", text: "q=a%20b%26c&x%20y&%C3%A9" });
    expect(codes("curl --data-urlencode name@file.txt https://a.example")).toEqual(["data-file"]);
  });

  it("puts the data into the URL with -G", () => {
    expect(parse("curl -G -d q=tea -d page=2 https://a.example/s?x=1")).toMatchObject({
      url: "https://a.example/s?x=1&q=tea&page=2",
      body: null,
      headers: [],
    });
    expect(parse("curl -G -d q=1 https://a.example/s").url).toBe("https://a.example/s?q=1");
    expect(codes("curl -G -d @f https://a.example")).toEqual(["data-file"]);
  });

  it("reads multipart form fields and files", () => {
    const request = parse(
      `curl -F name=Ada -F 'avatar=@photos/me.png;type=image/png' -F 'doc=@a.pdf;filename="cv.pdf"' --form-string 'raw=@not-a-file' https://a.example`,
    );
    expect(request.body).toEqual({
      type: "multipart",
      parts: [
        { type: "field", name: "name", value: "Ada" },
        {
          type: "file",
          name: "avatar",
          path: "photos/me.png",
          filename: "me.png",
          contentType: "image/png",
        },
        { type: "file", name: "doc", path: "a.pdf", filename: "cv.pdf", contentType: null },
        { type: "field", name: "raw", value: "@not-a-file" },
      ],
    });
    expect(request.headers).toEqual([]);
  });

  it("warns about form fields it can't read", () => {
    expect(codes("curl -F oops https://a.example")).toEqual(["invalid-form"]);
    expect(codes("curl -F 'text=<notes.txt' https://a.example")).toEqual(["form-file-content"]);
  });

  it("refuses -F together with -d, as curl does", () => {
    expect(parseCurl("curl -F a=1 -d b=2 https://a.example")).toMatchObject({
      ok: false,
      error: { code: "conflicting-body", column: 13 },
    });
  });
});

describe("parseCurl: authentication and flags", () => {
  it("reads -u with and without a password", () => {
    expect(parse("curl -u ada:s3:cret https://a.example").auth).toEqual({
      user: "ada",
      password: "s3:cret",
    });
    expect(parseCurl("curl --user ada https://a.example")).toMatchObject({
      ok: true,
      value: { auth: { user: "ada", password: "" } },
      warnings: [{ code: "missing-password" }],
    });
  });

  it("reads -k, -L and --compressed, also in a group such as -skL", () => {
    expect(parse("curl -skL --compressed https://a.example")).toMatchObject({
      insecure: true,
      followRedirects: true,
      compressed: true,
    });
    expect(parse("curl --location-trusted https://a.example").followRedirects).toBe(true);
  });

  it("reads a value that follows a group of short options", () => {
    expect(parse("curl -sX PUT https://a.example").method).toBe("PUT");
    expect(parse("curl -sXPOST https://a.example").method).toBe("POST");
  });
});

describe("parseCurl: options it doesn't convert", () => {
  it("notes options that only change what curl shows", () => {
    const warnings = warningsOf("curl -sSv -i --fail --http2 https://a.example");
    expect(warnings.map(({ code, severity }) => [code, severity])).toEqual(
      Array(6).fill(["ignored-option", "info"]),
    );
  });

  it("warns about options it doesn't convert, and skips their values", () => {
    const result = parseCurl(
      "curl -o out.html --max-time 5 -x http://proxy:8080 --digest https://a.example",
    );
    expect(result).toMatchObject({ ok: true, value: { url: "https://a.example" } });
    expect(
      codes("curl -o out.html --max-time 5 -x http://proxy:8080 --digest https://a.example"),
    ).toEqual([
      "unsupported-option",
      "unsupported-option",
      "unsupported-option",
      "unsupported-option",
    ]);
  });

  it("warns about unknown options with their position", () => {
    expect(warningsOf("curl --frobnicate -Z https://a.example")).toMatchObject([
      {
        code: "unknown-option",
        column: 6,
        message: expect.stringContaining("“--frobnicate”") as string,
      },
      { code: "unknown-option", column: 19, message: expect.stringContaining("“-Z”") as string },
    ]);
  });

  it("warns about negated options", () => {
    expect(codes("curl --no-compressed https://a.example")).toEqual(["unsupported-option"]);
  });

  it("never drops an option without a note", () => {
    const options = [
      "-s",
      "-v",
      "-o x",
      "--retry 3",
      "--cert c.pem",
      "--http1.1",
      "-4",
      "--proxy-insecure",
      "--foo",
    ];
    for (const option of options) {
      expect(warningsOf(`curl ${option} https://a.example`), option).toHaveLength(1);
    }
  });
});

describe("parseCurl: errors", () => {
  it("asks for a command when there is none", () => {
    expect(parseCurl("   ")).toMatchObject({
      ok: false,
      error: { code: "empty", severity: "info" },
    });
  });

  it("refuses commands other than curl", () => {
    expect(parseCurl("wget https://a.example")).toMatchObject({
      ok: false,
      error: { code: "not-curl", column: 1 },
    });
    expect(parse("/usr/bin/curl https://a.example").url).toBe("https://a.example");
    expect(parse("curl.exe https://a.example").url).toBe("https://a.example");
  });

  it("says which option misses its value", () => {
    expect(parseCurl("curl https://a.example -H")).toMatchObject({
      ok: false,
      error: { code: "missing-value", message: "“-H” needs a value after it.", column: 24 },
    });
    expect(parseCurl("curl https://a.example --data")).toMatchObject({
      ok: false,
      error: { code: "missing-value" },
    });
  });

  it("passes on errors of the shell syntax", () => {
    expect(parseCurl("curl 'https://a.example")).toMatchObject({
      ok: false,
      error: { code: "unclosed-quote" },
    });
  });
});
