import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { BASE64_STYLES, decodeBase64, decodeUtf8, encodeBase64, toDataUrl } from "../index";

const bytesOf = (text: string) => new TextEncoder().encode(text);

function decodeText(text: string): string | null {
  const result = decodeBase64(text);
  if (!result.ok) throw new Error(result.error.message);
  return decodeUtf8(result.value.bytes);
}

// RFC 4648, section 10.
const VECTORS = [
  ["", ""],
  ["f", "Zg=="],
  ["fo", "Zm8="],
  ["foo", "Zm9v"],
  ["foob", "Zm9vYg=="],
  ["fooba", "Zm9vYmE="],
  ["foobar", "Zm9vYmFy"],
] as const;

describe("encodeBase64 and decodeBase64", () => {
  it.each(VECTORS)("match RFC 4648 for %j", (text, base64) => {
    expect(encodeBase64(bytesOf(text))).toBe(base64);
    expect(encodeBase64(bytesOf(text), "url")).toBe(base64.replace(/=+$/, ""));
    expect(decodeText(base64)).toBe(text);
    expect(decodeText(base64.replace(/=+$/, ""))).toBe(text);
  });

  it.each(["👋🏽 👩‍👩‍👧", "Привіт, світе! Ёлка", "漢字", "\uFEFFwith a BOM", "a\0b"])(
    "keep the text %j",
    (text) => {
      for (const style of BASE64_STYLES) {
        expect(decodeText(encodeBase64(bytesOf(text), style))).toBe(text);
      }
    },
  );

  it("read back any bytes", () => {
    fc.assert(
      fc.property(fc.uint8Array(), fc.constantFrom(...BASE64_STYLES), (bytes, style) => {
        expect(decodeBase64(encodeBase64(bytes, style))).toMatchObject({
          value: { bytes: Uint8Array.from(bytes) },
        });
      }),
    );
  });

  it("handle large data", () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => i % 251);
    expect(encodeBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"));
    expect(decodeBase64(encodeBase64(bytes))).toMatchObject({ value: { bytes } });
  });

  it("use the URL-safe alphabet", () => {
    const bytes = Uint8Array.of(251, 255, 254);
    expect(encodeBase64(bytes)).toBe("+//+");
    expect(encodeBase64(bytes, "url")).toBe("-__-");
    expect(decodeBase64("-__-")).toMatchObject({ value: { bytes } });
  });
});

describe("decodeBase64", () => {
  it("ignores line breaks and spaces", () => {
    expect(decodeText(" Zm9v\r\n YmFy\n")).toBe("foobar");
    expect(decodeText("Zm9vYg=\n=")).toBe("foob");
  });

  it("reads data URLs", () => {
    const url = toDataUrl(bytesOf("foob"), "text/plain;charset=utf-8");
    expect(url).toBe("data:text/plain;charset=utf-8;base64,Zm9vYg==");
    expect(decodeText(url)).toBe("foob");
    expect(decodeBase64(url)).toMatchObject({ value: { mimeType: "text/plain" } });
    expect(decodeBase64("data:;base64,Zm9v")).toMatchObject({ value: { mimeType: undefined } });
    expect(decodeBase64("data:image/PNG;BASE64,Zm9v")).toMatchObject({
      value: { mimeType: "image/png" },
    });
  });

  it.each([
    ["Zm9v\nYm*y", "invalid-character", 2, 3],
    ["data:text/plain;base64,Zm9%", "invalid-character", 1, 27],
    ["Zm9v👋", "invalid-character", 1, 5],
    ["Zg==Zm8=", "padding-inside", 1, 3],
    ["=Zm9", "padding-inside", 1, 1],
    ["Zm9vY", "incomplete", 1, 6],
    ["Zm9vY===", "incomplete", 1, 6],
    ["Zm9vYg=", "wrong-padding", 1, 7],
    ["Zm9v=", "wrong-padding", 1, 5],
    [" data:text/plain,hi", "not-base64-url", 1, 2],
  ])("explains %j", (text, code, line, column) => {
    expect(decodeBase64(text)).toMatchObject({ ok: false, error: { code, line, column } });
  });

  it("says how many “=” are needed", () => {
    expect(decodeBase64("Zm9vYg=")).toMatchObject({
      error: { message: "The number of “=” at the end is wrong: 1 instead of 2." },
    });
    expect(decodeBase64("Zm9v====")).toMatchObject({ error: { code: "wrong-padding" } });
  });
});

it("decodeUtf8 rejects bytes that are not text", () => {
  expect(decodeUtf8(Uint8Array.of(0xff, 0xfe))).toBeNull();
});
