import { defineTool } from "@/registry/manifest";

export const jsonToTypes = defineTool({
  id: "json-to-types",
  slug: "json-to-types",
  name: "JSON to Types",
  description: "Turn sample JSON into TypeScript types or Zod schemas.",
  category: "json",
  tags: ["json", "typescript", "zod"],
  keywords: ["interface", "schema", "generate", "codegen", "infer", "quicktype", "convert"],
  icon: "code",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-14",
  featured: true,
  related: ["json-formatter"],
});
