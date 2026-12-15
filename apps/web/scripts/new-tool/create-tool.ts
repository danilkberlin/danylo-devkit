import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { stringify } from "yaml";

import { type CategorySlug, getCategory } from "../../src/registry/categories.ts";

const TEMPLATES = join(import.meta.dirname, "templates");

/** Package with the logic of a category's tools, without `tools-`. */
const PACKAGES: Record<CategorySlug, string> = {
  json: "json",
  security: "security",
  http: "http",
  database: "sql",
  devops: "devops",
  webhooks: "webhooks",
  utilities: "utils",
};

/** New packages copy their setup, and the versions of their tools, from this one. */
const MODEL_PACKAGE = "packages/tools-utils";

const KEBAB_CASE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
/** No characters with a meaning in MDX, so that the name needs no escaping there. */
const NAME = /^\p{L}[\p{L}\p{N} &.,+/→()'-]*$/u;

export interface NewTool {
  name: string;
  category: CategorySlug;
  /** Made from the name by default. */
  id?: string;
  description?: string;
  /** Package for the logic, e.g. `json` for `@devkit/tools-json`. By category by default. */
  package?: string;
  /** ISO date. */
  today: string;
}

export interface CreatedTool {
  id: string;
  /** Created and changed files, relative to the root of the repository. */
  files: string[];
  /** Name of the package, if it is new: the dependencies have to be installed then. */
  newPackage: string | null;
}

const toId = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[\p{M}']/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** Replaces `before` once, and fails when somebody changed the file so that it is gone. */
function replaceIn(text: string, before: string, after: string, file: string): string {
  if (!text.includes(before)) throw new Error(`${file} has no ${JSON.stringify(before)}.`);
  return text.replace(before, () => after);
}

/** Adds a line to a block of similar lines and sorts the block. */
function addSorted(text: string, pattern: RegExp, line: string, file: string): string {
  const block = text.match(pattern);
  if (!block) throw new Error(`${file} has no lines like ${line.trim()}`);
  const lines = [...block, line].toSorted((a, b) =>
    a.replace(/\W+/g, " ").localeCompare(b.replace(/\W+/g, " "), "en"),
  );
  return replaceIn(text, block.join("\n"), lines.join("\n"), file);
}

/**
 * Writes the files of a new tool and registers it. Checks everything first, so a mistake
 * changes nothing. The caller formats the files and sorts their imports.
 */
export function createTool(root: string, tool: NewTool): CreatedTool {
  const { category, today } = tool;
  const name = tool.name.trim();
  const id = tool.id ?? toId(name);
  const description = (tool.description ?? `TODO: say what ${name} does.`).trim();
  const packageId = tool.package ?? PACKAGES[category];

  if (!NAME.test(name) || name.length > 60) {
    throw new Error(
      "The name must start with a letter and have at most 60 letters, digits, spaces and & . , + / → ( ) ' -",
    );
  }
  if (!KEBAB_CASE.test(id))
    throw new Error(`The id "${id}" must be kebab-case. Set one with --id.`);
  if (!KEBAB_CASE.test(packageId))
    throw new Error(`The package "${packageId}" must be kebab-case.`);
  if (description === "" || description.length > 160 || description.includes("\n")) {
    throw new Error("The description must be one line of at most 160 characters.");
  }

  const words = id.split("-");
  const Component = words.map(capitalize).join("");
  const camel = Component.charAt(0).toLowerCase() + Component.slice(1);
  const packageName = `@devkit/tools-${packageId}`;
  const packageDir = `packages/tools-${packageId}`;
  const toolDir = `apps/web/src/tools/${id}`;

  const values: Record<string, string> = {
    id,
    name,
    description,
    category,
    camel,
    Component,
    CONSTANT: words.join("_").toUpperCase(),
    packageName,
    icon: getCategory(category).icon,
    today,
    idString: JSON.stringify(id),
    nameString: JSON.stringify(name),
    descriptionString: JSON.stringify(description),
    titleString: JSON.stringify(`${name} · Danylo DevKit`),
    frontmatter: stringify({ title: name, description }, { lineWidth: 0 }).trim(),
  };
  const render = (template: string) =>
    readFileSync(join(TEMPLATES, `${template}.txt`), "utf8").replace(
      /__([A-Za-z]+)__/g,
      (_, key: string) => {
        const value = values[key];
        if (value === undefined) throw new Error(`${template}: unknown placeholder "${key}".`);
        return value;
      },
    );

  const read = (file: string) => readFileSync(join(root, file), "utf8");
  const readJson = (file: string) => JSON.parse(read(file)) as Record<string, unknown>;
  const toJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

  const created = new Map<string, string>([
    [`${packageDir}/src/${id}/convert.ts`, render("convert.ts")],
    [`${packageDir}/src/${id}/convert.test.ts`, render("convert.test.ts")],
    [`${toolDir}/manifest.ts`, render("manifest.ts")],
    [`${toolDir}/${id}.tsx`, render("component.tsx")],
    [`${toolDir}/${id}.test.tsx`, render("component.test.tsx")],
    [`${toolDir}/${id}.e2e.ts`, render("e2e.ts")],
    [`${toolDir}/docs.test.ts`, render("docs.test.ts")],
    [`apps/web/content/docs/tools/${id}.mdx`, render("docs.mdx")],
    [`.changeset/${id}.md`, render("changeset.md")],
  ]);
  const changed = new Map<string, string>();

  const messagesFile = "apps/web/messages/en.json";
  const messages = readJson(messagesFile);
  if (camel in messages) {
    throw new Error(`${messagesFile} already has texts named "${camel}". Set another --id.`);
  }
  messages[camel] = {
    input: "Input",
    inputLabel: "Text to convert",
    placeholder: "Type or paste text…",
    output: "Output",
    outputLabel: "Converted text",
    idle: "Add text to convert it",
  };
  changed.set(messagesFile, toJson(messages));

  const toolsFile = "apps/web/src/registry/tools.ts";
  const typeImport = 'import type { ToolManifest } from "./manifest";';
  let tools = replaceIn(
    read(toolsFile),
    typeImport,
    `import { ${camel} } from "@/tools/${id}/manifest";\n${typeImport}`,
    toolsFile,
  );
  tools = replaceIn(tools, "\n];", `\n  ${camel},\n];`, toolsFile);
  changed.set(toolsFile, tools);

  const loadersFile = "apps/web/src/registry/loaders.ts";
  const loader = `  "${id}": () => import("@/tools/${id}/${id}"),`;
  changed.set(
    loadersFile,
    addSorted(read(loadersFile), /^ {2}"?[\w-]+"?: \(\) => import\(.*$/gm, loader, loadersFile),
  );

  const docsFile = "apps/web/content/docs/tools/index.mdx";
  const link = `- [${name}](/docs/tools/${id})`;
  changed.set(docsFile, addSorted(read(docsFile), /^- \[.*$/gm, link, docsFile));

  const indexFile = `${packageDir}/src/index.ts`;
  const exportLine = `export { convert${Component}, MAX_${values.CONSTANT}_LENGTH } from "./${id}/convert";\n`;
  const isNewPackage = !existsSync(join(root, packageDir));
  if (isNewPackage) {
    const manifest = readJson(`${MODEL_PACKAGE}/package.json`);
    manifest.name = packageName;
    manifest.dependencies = { "@devkit/core": "workspace:*" };
    created.set(`${packageDir}/package.json`, toJson(manifest));
    created.set(`${packageDir}/README.md`, render("package-readme.md"));
    created.set(indexFile, exportLine);

    const webFile = "apps/web/package.json";
    const web = readJson(webFile);
    const dependencies = { ...(web.dependencies as object), [packageName]: "workspace:*" };
    web.dependencies = Object.fromEntries(
      Object.entries(dependencies).toSorted(([a], [b]) => (a < b ? -1 : 1)),
    );
    changed.set(webFile, toJson(web));
  } else {
    changed.set(indexFile, read(indexFile) + exportLine);
  }

  const existing = [...created.keys()].filter((file) => existsSync(join(root, file)));
  if (existing.length > 0) {
    throw new Error(
      `These files already exist:\n${existing.map((file) => `- ${file}`).join("\n")}`,
    );
  }

  for (const [file, content] of [...created, ...changed]) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  }
  const files = [...created.keys(), ...changed.keys()];
  if (isNewPackage) {
    for (const config of ["eslint.config.js", "tsconfig.json", "vitest.config.ts"]) {
      cpSync(join(root, MODEL_PACKAGE, config), join(root, packageDir, config));
      files.push(`${packageDir}/${config}`);
    }
  }
  return { id, files: files.toSorted(), newPackage: isNewPackage ? packageName : null };
}
