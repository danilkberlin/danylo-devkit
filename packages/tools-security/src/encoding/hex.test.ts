import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { fromHex, toHex } from "./hex";

describe("hex", () => {
  it("reads back any bytes, in upper and lower case", () => {
    fc.assert(
      fc.property(fc.uint8Array(), (bytes) => {
        expect(fromHex(toHex(bytes))).toEqual(Uint8Array.from(bytes));
        expect(fromHex(toHex(bytes).toUpperCase())).toEqual(Uint8Array.from(bytes));
      }),
    );
  });

  it.each(["a", "0g", "0x00", "00 00", "00\n"])("rejects %j", (text) => {
    expect(fromHex(text)).toBeNull();
  });
});
