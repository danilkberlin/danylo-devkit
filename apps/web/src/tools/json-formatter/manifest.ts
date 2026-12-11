import { defineTool } from "@/registry/manifest";

export const jsonFormatter = defineTool({
  id: "json-formatter",
  slug: "json-formatter",
  name: "JSON Formatter",
  description: "Format, minify and sort JSON, with clear explanations of syntax errors.",
  category: "json",
  tags: ["json", "format", "minify"],
  keywords: ["beautify", "pretty print", "prettify", "validate", "lint", "indent", "sort keys"],
  icon: "braces",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-11",
  featured: true,
});
