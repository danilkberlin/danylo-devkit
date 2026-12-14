import { describe, expect, it } from "vitest";

import { decodeBase64, detectFileType } from "../index";

const fromText = (text: string) => new TextEncoder().encode(text);

describe("detectFileType", () => {
  // The first bytes of real files.
  it.each([
    ["iVBORw0KGgoAAAANSUhEUg==", "image/png", "png"],
    ["/9j/4AAQSkZJRgABAQ==", "image/jpeg", "jpg"],
    ["R0lGODlhAQABAIAAAA==", "image/gif", "gif"],
    ["UklGRiIAAABXRUJQVlA4", "image/webp", "webp"],
    ["AAAAIGZ0eXBhdmlmAAAA", "image/avif", "avif"],
    ["AAABAAEAEBAAAAEAIAA=", "image/x-icon", "ico"],
    ["JVBERi0xLjcK", "application/pdf", "pdf"],
    ["UEsDBBQAAAAIAA==", "application/zip", "zip"],
    ["H4sIAAAAAAAAAw==", "application/gzip", "gz"],
  ])("recognizes %s as %s", (base64, mimeType, extension) => {
    const result = decodeBase64(base64);
    if (!result.ok) throw new Error(result.error.message);
    expect(detectFileType(result.value.bytes)).toEqual({ mimeType, extension });
  });

  it.each([
    '<svg xmlns="http://www.w3.org/2000/svg"/>',
    '<?xml version="1.0"?>\n<!-- logo -->\n<svg>',
    "<!-- one --><!-- two -->\n<!DOCTYPE svg>\n<svg>",
  ])("recognizes SVG: %s", (text) => {
    expect(detectFileType(fromText(text))?.mimeType).toBe("image/svg+xml");
  });

  it.each(["", "Hello", "<p><svg></svg></p>", "GIF", "\0\0\0\0", "<!-- <svg>"])(
    "returns null for %j",
    (text) => {
      expect(detectFileType(fromText(text))).toBeNull();
    },
  );

  it("is fast on many comments without an SVG", () => {
    const bytes = fromText("<!--" + "--><!--".repeat(280));
    const start = performance.now();
    expect(detectFileType(bytes)).toBeNull();
    expect(performance.now() - start).toBeLessThan(500);
  });
});
