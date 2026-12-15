import { defineTool } from "@/registry/manifest";

export const jsonToTypes = defineTool({
  id: "json-to-types",
  slug: "json-to-types",
  name: "JSON to Types",
  description: "Turn sample JSON into types for TypeScript, Zod, Python or PHP.",
  category: "json",
  tags: ["json", "typescript", "zod", "python", "php"],
  keywords: [
    "interface",
    "schema",
    "generate",
    "codegen",
    "infer",
    "quicktype",
    "convert",
    "pydantic",
    "dto",
    "class",
  ],
  icon: "code",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-14",
  related: ["json-schema", "json-formatter"],
});
