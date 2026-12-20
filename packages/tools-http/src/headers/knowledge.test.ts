import { describe, expect, it } from "vitest";

import { findHeaderInfo, HEADER_CATEGORIES, HEADER_INFO } from "./knowledge";

describe("knowledge base of headers", () => {
  it("knows about 60 headers", () => {
    expect(HEADER_INFO.size).toBeGreaterThanOrEqual(60);
  });

  it.each([...HEADER_INFO.values()])("describes $name", ({ name, category, description, link }) => {
    expect(HEADER_CATEGORIES).toContain(category);
    expect(description.length).toBeGreaterThan(20);
    expect(description).toMatch(/^[A-Z].*\.$/s);
    expect(link).toMatch(/^https:\/\//);
    expect(name).toMatch(/^[A-Za-z-]+$/);
  });

  it("has every category", () => {
    const used = new Set([...HEADER_INFO.values()].map(({ category }) => category));
    expect([...used].sort()).toEqual([...HEADER_CATEGORIES].sort());
  });

  it("finds a header in any case", () => {
    expect(findHeaderInfo("content-security-policy")).toMatchObject({
      name: "Content-Security-Policy",
      category: "security",
      repeat: "each",
      link: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy",
    });
    expect(findHeaderInfo("X-Unknown")).toBeNull();
  });
});
