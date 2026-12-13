import { describe, expect, it } from "vitest";

import { absoluteUrl, resolveSiteUrl } from "./site-url";

describe("resolveSiteUrl", () => {
  it.each(["https://example.com", "https://example.com/"])("reads %s", (value) => {
    expect(resolveSiteUrl(value)).toBe("https://example.com");
  });

  it.each([undefined, ""])("falls back to localhost for %j", (value) => {
    expect(resolveSiteUrl(value)).toBe("http://localhost:3000");
  });

  it.each(["example.com", "ftp://example.com", "https://example.com/app", "https://a.com?b=1"])(
    "rejects %s",
    (value) => {
      expect(() => resolveSiteUrl(value)).toThrow("NEXT_PUBLIC_SITE_URL");
    },
  );
});

describe("absoluteUrl", () => {
  it("adds the address to a path", () => {
    expect(absoluteUrl("/")).toBe("http://localhost:3000/");
    expect(absoluteUrl("/tools/base64")).toBe("http://localhost:3000/tools/base64");
  });
});
