import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { MAX_COMMAND_LENGTH, splitCommand } from "./tokenize";

const values = (command: string) => {
  const result = splitCommand(command);
  if (!result.ok) throw new Error(result.error.message);
  return result.value.map(({ value }) => value);
};

describe("splitCommand in Bash", () => {
  it("splits at whitespace and keeps the start of each word", () => {
    expect(splitCommand("curl  -s\thttps://a.example")).toMatchObject({
      ok: true,
      value: [
        { value: "curl", start: 0 },
        { value: "-s", start: 6 },
        { value: "https://a.example", start: 9 },
      ],
    });
  });

  it("reads single quotes literally", () => {
    expect(values(`curl 'a "b" \\n $c'`)).toEqual(["curl", 'a "b" \\n $c']);
  });

  it("reads escapes in double quotes as Bash does", () => {
    expect(values(`curl "a \\"b\\" \\\\ \\n"`)).toEqual(["curl", 'a "b" \\ \\n']);
  });

  it("joins quoted and unquoted parts of one word", () => {
    expect(values(`curl -H'Accept: '"text/html"x`)).toEqual(["curl", "-HAccept: text/htmlx"]);
  });

  it("reads ANSI-C quotes, which Chrome uses for special characters", () => {
    expect(values(`curl $'{"a":"it\\'s\\n\\t\\u00e9\\x41\\101"}'`)).toEqual([
      "curl",
      `{"a":"it's\n\téAA"}`,
    ]);
    expect(values(`curl $'\\q\\U0001F600'`)).toEqual(["curl", "\\q😀"]);
  });

  it("removes line continuations, also with CRLF", () => {
    expect(values("curl \\\n  -s \\\r\n  https://a.example")).toEqual([
      "curl",
      "-s",
      "https://a.example",
    ]);
  });

  it("removes escapes outside quotes", () => {
    expect(values("curl a\\ b\\&c")).toEqual(["curl", "a b&c"]);
  });

  it("skips a copied prompt and comments", () => {
    expect(values("$ curl https://a.example # get it\n")).toEqual(["curl", "https://a.example"]);
  });

  it("keeps an empty quoted word", () => {
    expect(values("curl -d '' x")).toEqual(["curl", "-d", "", "x"]);
  });

  it("stops at a pipe and says so", () => {
    expect(splitCommand("curl https://a.example | jq .")).toMatchObject({
      ok: true,
      value: [{ value: "curl" }, { value: "https://a.example" }],
      warnings: [{ code: "rest-ignored", line: 1, column: 24 }],
    });
  });

  it("warns once about shell variables and keeps them as text", () => {
    expect(splitCommand(`curl -H "Authorization: Bearer $TOKEN" $HOST/\${PATH}`)).toMatchObject({
      ok: true,
      value: [{}, {}, { value: "Authorization: Bearer $TOKEN" }, { value: "$HOST/${PATH}" }],
      warnings: [
        { code: "shell-variable", message: expect.stringContaining("“$TOKEN”") as string },
      ],
    });
  });

  it("fails on a quote without its end", () => {
    expect(splitCommand(`curl -d '{"a":1}`)).toMatchObject({
      ok: false,
      error: { code: "unclosed-quote", line: 1, column: 9 },
    });
    expect(splitCommand(`curl "abc`)).toMatchObject({
      ok: false,
      error: { code: "unclosed-quote" },
    });
    expect(splitCommand(`curl $'abc`)).toMatchObject({
      ok: false,
      error: { code: "unclosed-quote" },
    });
  });

  it("refuses very long commands", () => {
    expect(splitCommand("x".repeat(MAX_COMMAND_LENGTH + 1))).toMatchObject({
      ok: false,
      error: { code: "too-long" },
    });
  });

  it('reads a ^" in single quotes as text', () => {
    expect(values(`curl '^"' https://example.com`)).toEqual(["curl", '^"', "https://example.com"]);
  });

  it("reads back any word that is put in single quotes", () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { minLength: 1, maxLength: 5 }), (words) => {
        const quoted = words.map((word) => `'${word.replaceAll("'", `'\\''`)}'`).join(" ");
        expect(values(`curl ${quoted}`)).toEqual(["curl", ...words]);
      }),
    );
  });
});

describe("splitCommand in cmd", () => {
  it("reads Chrome's “Copy as cURL (cmd)”", () => {
    const command = [
      'curl ^"https://api.example.com/items?a=1^&b=2^" ^',
      '  -H ^"accept: application/json^" ^',
      '  --data-raw ^"^{^\\^"name^\\^":^\\^"Ada^\\^"^}^"',
    ].join("\r\n");
    expect(values(command)).toEqual([
      "curl",
      "https://api.example.com/items?a=1&b=2",
      "-H",
      "accept: application/json",
      "--data-raw",
      '{"name":"Ada"}',
    ]);
  });

  it("keeps backslashes that come before no quote", () => {
    expect(values('curl ^"C:\\files\\a.txt^" \\\\^"x^"')).toEqual([
      "curl",
      "C:\\files\\a.txt",
      "\\x",
    ]);
  });

  it("fails on a quote without its end", () => {
    expect(splitCommand('curl ^"abc')).toMatchObject({
      ok: false,
      error: { code: "unclosed-quote" },
    });
  });
});
