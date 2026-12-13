import { describe, expect, it } from "vitest";

import type { ToolManifest } from "@/registry/manifest";
import { tools } from "@/registry/tools";
import { validateTools } from "@/registry/validate";
import { makeTool } from "@/test/tool";

describe("validateTools", () => {
  it("accepts the site's own tools", () => {
    expect(() => {
      validateTools(tools);
    }).not.toThrow();
  });

  it("accepts valid manifests", () => {
    expect(() => {
      validateTools([makeTool("a", { related: ["b"] }), makeTool("b")]);
    }).not.toThrow();
  });

  it.each<[string, Partial<ToolManifest>, RegExp]>([
    ["slug format", { slug: "JSON Formatter" }, /a: slug: must be kebab-case/],
    ["empty name", { name: " " }, /a: name: must not be empty/],
    ["long description", { description: "x".repeat(161) }, /a: description: /],
    ["unknown category", { category: "games" as "json" }, /a: category: /],
    ["no tags", { tags: [] }, /a: tags: /],
    ["unknown icon", { icon: "unicorn" as "braces" }, /a: icon: /],
    ["impossible date", { addedAt: "2026-02-30" }, /a: addedAt: /],
    ["unknown field", { colour: "red" } as Partial<ToolManifest>, /a: manifest: .*colour/],
    ["unknown related tool", { related: ["b"] }, /a: related: unknown tool "b"/],
    ["itself as related", { related: ["a"] }, /a: related: lists itself/],
  ])("rejects %s", (_name, overrides, message) => {
    expect(() => {
      validateTools([makeTool("a", overrides)]);
    }).toThrow(message);
  });

  it("rejects duplicate ids and slugs, and reports every problem at once", () => {
    const run = () => {
      validateTools([makeTool("a"), makeTool("a"), makeTool("b", { slug: "a", name: "" })]);
    };

    expect(run).toThrow(/a: duplicate id/);
    expect(run).toThrow(/b: duplicate slug "a"/);
    expect(run).toThrow(/b: name: must not be empty/);
  });

  it("rejects tools that share their name or description", () => {
    const same = { name: "Same", description: "Same text." };
    const run = () => {
      validateTools([makeTool("a", same), makeTool("b", same)]);
    };

    expect(run).toThrow(/b: duplicate name "Same"/);
    expect(run).toThrow(/b: duplicate description/);
  });
});
