import { describe, expect, it } from "vitest";

import { offsetAt, positionAt } from "./index";

const TEXT = "ab\ncd\r\nef\rg";

describe("positionAt", () => {
  it.each([
    [0, 1, 1],
    [2, 1, 3],
    [3, 2, 1],
    [7, 3, 1],
    [10, 4, 1],
    [11, 4, 2],
    [-5, 1, 1],
    [99, 4, 2],
  ])("offset %i is line %i, column %i", (offset, line, column) => {
    expect(positionAt(TEXT, offset)).toEqual({ line, column });
  });

  it("handles empty text and counts emoji as two units", () => {
    expect(positionAt("", 0)).toEqual({ line: 1, column: 1 });
    expect(positionAt("👋x", 2)).toEqual({ line: 1, column: 3 });
  });
});

describe("offsetAt", () => {
  it("reverses positionAt for every offset outside a \\r\\n pair", () => {
    for (let offset = 0; offset <= TEXT.length; offset++) {
      if (TEXT.slice(offset - 1, offset + 1) === "\r\n") continue;
      expect(offsetAt(TEXT, positionAt(TEXT, offset))).toBe(offset);
    }
  });

  it("clamps positions outside the text", () => {
    expect(offsetAt(TEXT, { line: 1, column: 99 })).toBe(2);
    expect(offsetAt(TEXT, { line: 99, column: 1 })).toBe(10);
    expect(offsetAt(TEXT, { line: 1, column: 0 })).toBe(0);
  });
});
