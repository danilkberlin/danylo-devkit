/**
 * Writes the table of tools in README.md from the registry: `pnpm readme`. With `--check`,
 * changes nothing and fails when the table is out of date. CI does that.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";

import { updateReadme } from "./tool-table.ts";

// The manifests import with the alias from tsconfig.json, which Node doesn't know.
const src = new URL("../../src/", import.meta.url);
registerHooks({
  resolve: (specifier, context, next) =>
    next(
      specifier.startsWith("@/") ? new URL(`${specifier.slice(2)}.ts`, src).href : specifier,
      context,
    ),
});
const { tools } = await import("../../src/registry/tools.ts");

const file = join(import.meta.dirname, "../../../../README.md");
const current = readFileSync(file, "utf8");
const updated = updateReadme(current, tools);

if (!process.argv.includes("--check")) {
  writeFileSync(file, updated);
} else if (updated !== current) {
  console.error("The table of tools in README.md is out of date. Run pnpm readme and commit it.");
  process.exit(1);
}
