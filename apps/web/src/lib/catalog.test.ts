import { describe, expect, it } from "vitest";

import {
  type CatalogFilters,
  DEFAULT_FILTERS,
  filterTools,
  parseFilters,
  serializeFilters,
} from "@/lib/catalog";
import { makeTool } from "@/test/tool";

describe("filters in the URL", () => {
  it.each<[string, CatalogFilters]>([
    ["", DEFAULT_FILTERS],
    ["q=json+diff", { ...DEFAULT_FILTERS, query: "json diff" }],
    ["q=a%26b&category=http&sort=recent", { query: "a&b", category: "http", sort: "recent" }],
  ])("reads and writes %j", (search, filters) => {
    expect(parseFilters(new URLSearchParams(search))).toEqual(filters);
    expect(serializeFilters(filters)).toBe(search);
  });

  it("ignores unknown values", () => {
    expect(parseFilters(new URLSearchParams("category=games&sort=random"))).toEqual(
      DEFAULT_FILTERS,
    );
  });

  it("leaves out a blank query", () => {
    expect(serializeFilters({ ...DEFAULT_FILTERS, query: "  " })).toBe("");
  });
});

describe("filterTools", () => {
  const old = makeTool("old", { popularity: 5, addedAt: "2026-01-01" });
  const b = makeTool("b", { category: "http" });
  const a = makeTool("a");
  const search = () => [b, old, a];
  const filter = (filters: Partial<CatalogFilters>) =>
    filterTools(search, { ...DEFAULT_FILTERS, ...filters });

  it("sorts by popularity, then name", () => {
    expect(filter({})).toEqual([old, a, b]);
  });

  it("sorts by date, also while searching", () => {
    expect(filter({ sort: "recent" })).toEqual([a, b, old]);
    expect(filter({ sort: "recent", query: "x" })).toEqual([a, b, old]);
  });

  it("keeps the order of search results", () => {
    expect(filter({ query: "x" })).toEqual([b, old, a]);
  });

  it("filters by category", () => {
    expect(filter({ category: "http" })).toEqual([b]);
  });
});
