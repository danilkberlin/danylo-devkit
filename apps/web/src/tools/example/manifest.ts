import { defineTool } from "@/registry/manifest";

/**
 * Shows how a tool is put together and gives `/tools/[slug]` a page to build: a static
 * export needs at least one. Remove it once JSON Formatter (DK-101) is registered.
 */
export const exampleTool = defineTool({
  id: "example",
  slug: "example",
  name: "Example Tool",
  description: "Counts characters, words and lines. A reference for building new tools.",
  category: "utilities",
  tags: ["example"],
  icon: "wrench",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-11",
});
