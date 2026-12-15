import { defineTool } from "@/registry/manifest";

export const jsonSchema = defineTool({
  id: "json-schema",
  slug: "json-schema",
  name: "JSON Schema",
  description: "Generate a JSON Schema from JSON, or check JSON against one.",
  category: "json",
  tags: ["json", "schema", "validation"],
  keywords: ["validate", "validator", "generate", "check", "draft 2020-12", "ajv", "infer"],
  icon: "braces",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-15",
  related: ["json-to-types", "json-formatter"],
});
