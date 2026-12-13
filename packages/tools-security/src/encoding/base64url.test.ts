import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { fromBase64Url, toBase64Url } from "../index";

describe("base64url", () => {
  it("matches the example of RFC 7515, appendix C", () => {
    const bytes = Uint8Array.of(3, 236, 255, 224, 193);
    expect(toBase64Url(bytes)).toBe("A-z_4ME");
    expect(fromBase64Url("A-z_4ME")).toEqual(bytes);
  });

  it("reads back any bytes", () => {
    fc.assert(
      fc.property(fc.uint8Array(), (bytes) => {
        expect(fromBase64Url(toBase64Url(bytes))).toEqual(Uint8Array.from(bytes));
      }),
    );
  });

  it.each(["A+z/4ME", "A-z_4ME=", "A-z 4ME", "A-z_4\n", "A", "ABCDE", "é"])(
    "rejects %j",
    (text) => {
      expect(fromBase64Url(text)).toBeNull();
    },
  );
});
