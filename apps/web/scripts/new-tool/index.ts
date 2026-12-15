/**
 * Creates a new tool that already works: `pnpm new:tool "JSON Schema Validator" --category json`.
 * See docs/adding-a-tool.md.
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { CATEGORY_SLUGS } from "../../src/registry/categories.ts";
import { createTool } from "./create-tool.ts";

const USAGE = `Usage: pnpm new:tool <name> --category <category> [options]

  --category     ${CATEGORY_SLUGS.join(", ")}
  --description  One sentence, at most 160 characters
  --id           Kebab-case id and address, made from the name by default
  --package      Package for the logic, e.g. json for @devkit/tools-json. By category
                 by default, and created when it doesn't exist`;

const root = join(import.meta.dirname, "../../../..");

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function run(cwd: string, ...args: string[]): void {
  const { status } = spawnSync("pnpm", args, { cwd: join(root, cwd), stdio: "inherit" });
  if (status !== 0) fail(`The files are there, but this failed: pnpm ${args.join(" ")}`);
}

function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        category: { type: "string" },
        description: { type: "string" },
        id: { type: "string" },
        package: { type: "string" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch (error) {
    return fail(`${(error as Error).message}\n\n${USAGE}`);
  }
}

const { values, positionals } = readArguments();
if (values.help) {
  console.info(USAGE);
  process.exit();
}
const [name] = positionals;
const category = CATEGORY_SLUGS.find((slug) => slug === values.category);
if (!name || positionals.length > 1) fail(`Give one name, in quotes.\n\n${USAGE}`);
if (!category) fail(`Choose a category.\n\n${USAGE}`);

const create = () => {
  try {
    const { id, description, package: packageId } = values;
    const today = new Date().toISOString().slice(0, 10);
    return createTool(root, { name, category, id, description, package: packageId, today });
  } catch (error) {
    return fail((error as Error).message);
  }
};
const { id, files, newPackage } = create();

// In CI, pnpm would refuse to add the new package to the lockfile.
if (newPackage) run(".", "install", "--no-frozen-lockfile");

// Sorts the imports and exports, then wraps long lines.
const inPackage = files.filter((file) => /^packages\/.*\.ts$/.test(file));
const inWeb = files.filter((file) => /^apps\/web\/.*\.tsx?$/.test(file));
for (const group of [inPackage, inWeb]) {
  const workspace = group[0]?.split("/").slice(0, 2).join("/") ?? ".";
  run(workspace, "exec", "eslint", "--fix", ...group.map((file) => join(root, file)));
}
run(".", "exec", "prettier", "--write", "--log-level", "warn", ...files);
run(".", "readme");

console.info(`
Created ${name}:
${files.map((file) => `  ${file}`).join("\n")}

Added it to the table in README.md.

It works already: run pnpm dev and open http://localhost:3000/tools/${id}
Next, replace the example and every TODO. See docs/adding-a-tool.md.`);
