import { describe, expect, it } from "vitest";

import { createRegistry } from "@/registry";
import { categories, CATEGORY_SLUGS, getCategory } from "@/registry/categories";
import { makeTool } from "@/test/tool";

const formatter = makeTool("json-formatter", { name: "JSON Formatter", related: ["jwt"] });
const diff = makeTool("json-diff", { name: "JSON Diff" });
const jwt = makeTool("jwt", { name: "JWT Debugger", slug: "jwt-debugger", category: "security" });
const registry = createRegistry([jwt, formatter, diff]);

describe("registry helpers", () => {
  it("lists tools by name", () => {
    expect(registry.getTools()).toEqual([diff, formatter, jwt]);
  });

  it("finds a tool by slug, not by id", () => {
    expect(registry.getTool("jwt-debugger")).toBe(jwt);
    expect(registry.getTool("jwt")).toBeUndefined();
  });

  it("filters by category", () => {
    expect(registry.getByCategory("json")).toEqual([diff, formatter]);
    expect(registry.getByCategory("devops")).toEqual([]);
  });

  it("lists featured tools by popularity, up to the limit", () => {
    const a = makeTool("a", { featured: true });
    const b = makeTool("b", { featured: true, popularity: 2 });
    const list = createRegistry([a, b, makeTool("c", { popularity: 9 })]);

    expect(list.getFeatured()).toEqual([b, a]);
    expect(list.getFeatured(1)).toEqual([b]);
  });

  it("puts named related tools first, then the same category, without the tool itself", () => {
    expect(registry.getRelated(formatter)).toEqual([jwt, diff]);
    expect(registry.getRelated(diff)).toEqual([formatter]);
    expect(registry.getRelated(jwt)).toEqual([]);
  });

  it("limits and deduplicates related tools", () => {
    const a = makeTool("a", { related: ["b"] });
    const list = createRegistry([a, ...["b", "c", "d"].map((id) => makeTool(id))]);

    expect(list.getRelated(a).map((tool) => tool.id)).toEqual(["b", "c", "d"]);
    expect(list.getRelated(a, 2).map((tool) => tool.id)).toEqual(["b", "c"]);
  });
});

describe("categories", () => {
  it("has details for every slug, in order", () => {
    expect(categories.map((category) => category.slug)).toEqual(CATEGORY_SLUGS);
    expect(getCategory("json").name).toBe("JSON");
  });

  it("has its own texts for every page", () => {
    for (const key of ["title", "description", "intro"] as const) {
      expect(new Set(categories.map((category) => category[key])).size).toBe(categories.length);
    }
    for (const { slug, description } of categories) {
      expect(description.length, slug).toBeLessThanOrEqual(160);
    }
  });
});
