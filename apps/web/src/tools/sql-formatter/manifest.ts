import { defineTool } from "@/registry/manifest";

export const sqlFormatter = defineTool({
  id: "sql-formatter",
  slug: "sql-formatter",
  name: "SQL Formatter",
  description: "Format or minify SQL for PostgreSQL, MySQL, SQLite and 17 other dialects.",
  category: "database",
  tags: ["sql", "format", "minify"],
  keywords: [
    "beautify",
    "pretty print",
    "prettify",
    "query",
    "postgres",
    "mariadb",
    "sql server",
    "oracle",
    "bigquery",
    "snowflake",
  ],
  icon: "database",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-14",
  featured: true,
  related: ["json-formatter"],
});
