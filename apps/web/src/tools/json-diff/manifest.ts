import { defineTool } from "@/registry/manifest";

export const jsonDiff = defineTool({
  id: "json-diff",
  slug: "json-diff",
  name: "JSON Diff",
  description: "Compare two JSON documents by structure and go through the changes.",
  category: "json",
  tags: ["json", "diff", "compare"],
  keywords: ["difference", "changes", "delta", "structural", "side by side", "ignore keys"],
  icon: "compare",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-13",
  featured: true,
  related: ["json-formatter"],
});
