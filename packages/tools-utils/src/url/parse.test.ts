import { describe, expect, it } from "vitest";

import { parseUrl, type QueryParam, replaceQuery, type UrlInfo } from "../index";

function parse(text: string): UrlInfo {
  const result = parseUrl(text);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("parseUrl", () => {
  it("shows every part", () => {
    expect(
      parse("https://user:p%40ss@example.com:8443/a%20b/c?q=x+y&tag=%C3%A9&empty=&flag#top%21"),
    ).toEqual({
      scheme: "https",
      username: "user",
      password: "p@ss",
      host: "example.com",
      port: { number: "8443", isDefault: false },
      path: "/a b/c",
      params: [
        { name: "q", value: "x y", raw: "q=x+y" },
        { name: "tag", value: "é", raw: "tag=%C3%A9" },
        { name: "empty", value: "", raw: "empty=" },
        { name: "flag", value: "", raw: "flag" },
      ],
      fragment: "top!",
    });
  });

  it("knows default ports", () => {
    expect(parse("https://a.b").port).toEqual({ number: "443", isDefault: true });
    expect(parse("ws://a.b:80/").port).toEqual({ number: "80", isDefault: true });
    expect(parse("custom://a.b/").port).toBeUndefined();
  });

  it.each(["example.com/a?b=1", "localhost:3000/a?b=1", "localhost?b=1", "a.example.com:80?b=1"])(
    "adds the missing scheme to %s",
    (url) => {
      const result = parseUrl(url);
      expect(result).toMatchObject({ warnings: [{ code: "no-scheme", severity: "info" }] });
      expect(parse(url)).toMatchObject({ scheme: undefined, params: [{ name: "b", value: "1" }] });
      expect(parse(url).host).toMatch(/^(?:localhost|(?:a\.)?example\.com)$/);
    },
  );

  it.each(["/a/b?c=1#d", "?c=1#d", "a/b?c=1#d", "../b?c=1#d"])(
    "reads the relative URL %s",
    (url) => {
      expect(parse(url)).toMatchObject({ params: [{ name: "c", value: "1" }], fragment: "d" });
      expect(parse(url).host).toBeUndefined();
    },
  );

  it("reads URLs without a host", () => {
    expect(parse("mailto:a@b.c?subject=Hi%20there")).toMatchObject({
      scheme: "mailto",
      host: undefined,
      path: "a@b.c",
      params: [{ name: "subject", value: "Hi there" }],
    });
    expect(parse("tel:123")).toMatchObject({ scheme: "tel", path: "123" });
  });

  it("splits only at the first “?”, “#” and “=”", () => {
    expect(parse("/a?b=c=d?e&&f=1#g?h#i")).toMatchObject({
      params: [
        { name: "b", value: "c=d?e" },
        { name: "f", value: "1" },
      ],
      fragment: "g?h#i",
    });
  });

  it("warns about wrong escapes and keeps them", () => {
    const result = parseUrl("\n https://a.b/x?ok=%20&off=50%&c=%41");
    expect(result).toMatchObject({
      warnings: [{ code: "bad-escape", line: 2, column: 29, severity: "warning" }],
      value: { params: [{ value: " " }, { name: "off", value: "50%" }, { value: "A" }] },
    });
    expect(parse("https://a.b/%zz#%").path).toBe("/%zz");
  });

  it.each([
    ["", "empty-url"],
    ["https://", "invalid-url"],
    ["https://a b/", "invalid-url"],
    ["http://a.b:99999", "invalid-url"],
  ])("rejects %j", (url, code) => {
    expect(parseUrl(url)).toMatchObject({ ok: false, error: { code } });
  });
});

describe("replaceQuery", () => {
  const url = "https://a.b/x%2Fy?a=1+2&flag&c=%c3%a9#top";

  it("leaves everything else as it was", () => {
    const { params } = parse(url);
    expect(replaceQuery(url, params)).toBe(url);

    const changed: QueryParam[] = params.map((param) =>
      param.name === "a" ? { name: "a", value: "3&4 ö" } : param,
    );
    expect(replaceQuery(url, changed)).toBe("https://a.b/x%2Fy?a=3%264%20%C3%B6&flag&c=%c3%a9#top");
  });

  it("adds and removes the query", () => {
    expect(replaceQuery(url, [])).toBe("https://a.b/x%2Fy#top");
    expect(replaceQuery(url, [{ name: "", value: "" }])).toBe("https://a.b/x%2Fy#top");
    expect(replaceQuery(" /a \n", [{ name: "b", value: "" }])).toBe("/a?b=");
    expect(replaceQuery("", [{ name: "b", value: "\ud83d" }])).toBe("?b=%EF%BF%BD");
  });

  it("gives back what was put in", () => {
    const params = [
      { name: "a b", value: "&=#?+%" },
      { name: "a b", value: "👋" },
      { name: "", value: "x" },
    ];
    expect(parse(replaceQuery("/", params)).params).toMatchObject(params);
  });
});
