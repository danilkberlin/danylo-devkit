import { describe, expect, it } from "vitest";

import { createSearch, createToolSearch } from "@/registry/search";
import { makeTool } from "@/test/tool";

const formatter = makeTool("json-formatter", {
  name: "JSON Formatter",
  description: "Make data readable.",
  tags: ["minify"],
  keywords: ["beautify", "pretty print"],
});
const jwt = makeTool("jwt", {
  name: "JWT Debugger",
  description: "Decode tokens, also from JSON files.",
  tags: ["auth"],
});
const search = createToolSearch([jwt, formatter]);

describe("createToolSearch", () => {
  it.each([
    ["name", "formatter"],
    ["description", "readable"],
    ["tag", "minify"],
    ["keyword", "beautify"],
    ["different case", "FORMATTER"],
    ["typo", "fromatter"],
    ["beginning of a word", "form"],
    ["words from different fields, in any order", "  print json "],
  ])("finds a tool by %s", (_name, query) => {
    expect(search(query)).toEqual([formatter]);
  });

  it("ranks a match in the name above one in the description", () => {
    expect(search("json")).toEqual([formatter, jwt]);
  });

  it("needs every word to match", () => {
    expect(search("json kubernetes")).toEqual([]);
  });

  it("returns every tool for an empty query", () => {
    expect(search("  ")).toEqual([jwt, formatter]);
  });

  it("finds translated and English names", () => {
    const german = createToolSearch([formatter], () => ({
      name: "JSON-Formatierer",
      description: "Daten lesbar machen.",
    }));

    expect(german("lesbar")).toEqual([formatter]);
    expect(german("json formatter")).toEqual([formatter]);
  });
});

describe("createSearch", () => {
  it("puts the entry with the typed name first", () => {
    const entry = (name: string, terms: string[] = []) => ({ item: name, name, terms });
    const find = createSearch([
      entry("JSON Formatter", ["minify json", "minify", "json"]),
      entry("How to minify JSON"),
      entry("Minify JSON"),
    ]);

    expect(find("minify json")).toEqual(["Minify JSON", "How to minify JSON", "JSON Formatter"]);
  });
});
