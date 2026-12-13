import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { decodeUrl, encodeUrl, URL_MODES } from "../index";

const valueOf = (result: ReturnType<typeof encodeUrl>) => {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
};

describe("encodeUrl", () => {
  it.each([
    ["component", "https%3A%2F%2Fa.b%2Fc%20d%3Fe%3D1%262%23f%2B!*'()~"],
    ["uri", "https://a.b/c%20d?e=1&2#f+!*'()~"],
    ["form", "https%3A%2F%2Fa.b%2Fc+d%3Fe%3D1%262%23f%2B%21*%27%28%29%7E"],
  ] as const)("encodes for %s", (mode, expected) => {
    expect(valueOf(encodeUrl("https://a.b/c d?e=1&2#f+!*'()~", mode))).toBe(expected);
  });

  it("writes forms like URLSearchParams", () => {
    fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), (text) => {
        const expected = new URLSearchParams([["", text]]).toString().slice(1);
        expect(valueOf(encodeUrl(text, "form"))).toBe(expected);
      }),
    );
  });

  it("explains half a character", () => {
    expect(encodeUrl("ok\n a\ud83d", "component")).toMatchObject({
      error: { code: "broken-character", line: 2, column: 3 },
    });
  });
});

describe("decodeUrl", () => {
  it("reads back any text", () => {
    fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), fc.constantFrom(...URL_MODES), (text, mode) => {
        // `encodeURI` doesn't touch escapes that are already there.
        fc.pre(mode !== "uri" || !text.includes("%"));
        expect(valueOf(decodeUrl(valueOf(encodeUrl(text, mode)), mode))).toBe(text);
      }),
    );
  });

  it("treats “+” as a space only in forms, and keeps separators of whole URLs", () => {
    expect(valueOf(decodeUrl("a+b%20c%2Fd", "form"))).toBe("a b c/d");
    expect(valueOf(decodeUrl("a+b%20c%2Fd", "component"))).toBe("a+b c/d");
    expect(valueOf(decodeUrl("a+b%20c%2Fd", "uri"))).toBe("a+b c%2Fd");
  });

  it.each([
    ["100%", "bad-escape", "“%” is not a valid escape.", 1, 4],
    ["50% off", "bad-escape", "“%” is not a valid escape.", 1, 3],
    ["a\n%zz", "bad-escape", "“%zz” is not a valid escape.", 2, 1],
    ["%20%4", "bad-escape", "“%4” is not a valid escape.", 1, 4],
    ["caf%E9", "not-utf8", "“%E9” doesn't stand for a UTF-8 character.", 1, 4],
    ["%20%D0%9F%D1", "not-utf8", "“%D1” doesn't stand for a UTF-8 character.", 1, 10],
    ["%80", "not-utf8", "“%80” doesn't stand for a UTF-8 character.", 1, 1],
    ["%FF %", "not-utf8", "“%FF” doesn't stand for a UTF-8 character.", 1, 1],
    ["% %FF", "bad-escape", "“%” is not a valid escape.", 1, 1],
  ])("explains %j", (text, code, message, line, column) => {
    for (const mode of URL_MODES) {
      expect(decodeUrl(text, mode)).toMatchObject({
        ok: false,
        error: { code, message, line, column },
      });
    }
  });
});
