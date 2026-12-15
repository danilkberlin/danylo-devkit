import { defineTool } from "@/registry/manifest";

export const envDiff = defineTool({
  id: "env-diff",
  slug: "env-diff",
  name: "Environment Diff",
  description: "Compare two .env files and find missing variables, without showing their values.",
  category: "devops",
  tags: ["env", "dotenv", "diff"],
  keywords: [
    "environment variables",
    "compare",
    "missing",
    "duplicates",
    "secrets",
    "config",
    "configuration",
    "env example",
  ],
  icon: "fileCompare",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-15",
  featured: true,
  related: ["json-diff", "cron-parser"],
});
