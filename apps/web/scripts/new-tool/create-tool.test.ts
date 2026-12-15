// @vitest-environment node
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { parseFrontmatter } from "@/lib/docs/frontmatter";
import { checkToolDocs } from "@/lib/docs/tool-docs";
import { makeTool } from "@/test/tool";

import { createTool, type NewTool } from "./create-tool";

const repository = join(import.meta.dirname, "../../../..");
const COPIED = [
  "apps/web/package.json",
  "apps/web/messages/en.json",
  "apps/web/src/registry/tools.ts",
  "apps/web/src/registry/loaders.ts",
  "apps/web/content/docs/tools/index.mdx",
  "packages/tools-utils/package.json",
  "packages/tools-utils/eslint.config.js",
  "packages/tools-utils/tsconfig.json",
  "packages/tools-utils/vitest.config.ts",
  "packages/tools-utils/src/index.ts",
];

let root: string;
const read = (file: string) => readFileSync(join(root, file), "utf8");
const snapshot = () =>
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => [file, readFileSync(file, "utf8")]);
const create = (tool: Partial<NewTool> = {}) =>
  createTool(root, {
    name: "Generated Tool",
    category: "utilities",
    today: "2026-12-15",
    ...tool,
  });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "devkit-new-tool-"));
  for (const file of COPIED) cpSync(join(repository, file), join(root, file));
});
afterEach(() => {
  rmSync(root, { recursive: true });
});

describe("createTool", () => {
  it("creates all files of a tool, without leftover placeholders", () => {
    const { id, files, newPackage } = create();

    expect(id).toBe("generated-tool");
    expect(newPackage).toBeNull();
    expect(files).toEqual([
      ".changeset/generated-tool.md",
      "apps/web/content/docs/tools/generated-tool.mdx",
      "apps/web/content/docs/tools/index.mdx",
      "apps/web/messages/en.json",
      "apps/web/src/registry/loaders.ts",
      "apps/web/src/registry/tools.ts",
      "apps/web/src/tools/generated-tool/docs.test.ts",
      "apps/web/src/tools/generated-tool/generated-tool.e2e.ts",
      "apps/web/src/tools/generated-tool/generated-tool.test.tsx",
      "apps/web/src/tools/generated-tool/generated-tool.tsx",
      "apps/web/src/tools/generated-tool/manifest.ts",
      "packages/tools-utils/src/generated-tool/convert.test.ts",
      "packages/tools-utils/src/generated-tool/convert.ts",
      "packages/tools-utils/src/index.ts",
    ]);
    for (const file of files) expect(read(file), file).not.toMatch(/__\w+__/);
  });

  it("registers the tool everywhere", () => {
    create();

    const tools = read("apps/web/src/registry/tools.ts");
    expect(tools).toContain('import { generatedTool } from "@/tools/generated-tool/manifest";');
    expect(tools).toMatch(/\n {2}generatedTool,\n\];/);
    // In order, whatever other tools there are.
    const loaders = read("apps/web/src/registry/loaders.ts").match(
      /(?<=import\("@\/tools\/)[\w-]+/g,
    );
    expect(loaders).toContain("generated-tool");
    expect(loaders).toEqual(loaders?.toSorted());
    const links = read("apps/web/content/docs/tools/index.mdx").match(/(?<=^- \[).*(?=\]\()/gm);
    expect(links).toContain("Generated Tool");
    expect(links).toEqual(links?.toSorted((a, b) => a.localeCompare(b, "en")));
    expect(JSON.parse(read("apps/web/messages/en.json"))).toHaveProperty("generatedTool.input");
    expect(read("packages/tools-utils/src/index.ts")).toContain('from "./generated-tool/convert"');
  });

  it("writes documentation that follows the template", () => {
    create({ description: 'Reads "a": b.' });

    const file = "apps/web/content/docs/tools/generated-tool.mdx";
    const { frontmatter, body } = parseFrontmatter(read(file), file);
    expect(frontmatter).toMatchObject({ title: "Generated Tool", description: 'Reads "a": b.' });
    const page = { ...frontmatter, body, file, slug: ["tools", "generated-tool"], href: "" };
    expect(() => {
      checkToolDocs([page], [makeTool("generated-tool")]);
    }).not.toThrow();
  });

  it("creates the package when the category has none yet", () => {
    const { files, newPackage } = create({ category: "webhooks" });

    expect(newPackage).toBe("@devkit/tools-webhooks");
    expect(files).toContain("packages/tools-webhooks/vitest.config.ts");
    const manifest = JSON.parse(read("packages/tools-webhooks/package.json")) as object;
    const model = JSON.parse(read("packages/tools-utils/package.json")) as object;
    expect(manifest).toEqual({
      ...model,
      name: "@devkit/tools-webhooks",
      dependencies: { "@devkit/core": "workspace:*" },
    });
    expect(JSON.parse(read("apps/web/package.json"))).toHaveProperty(
      ["dependencies", "@devkit/tools-webhooks"],
      "workspace:*",
    );
  });

  it("makes the id from the name, or takes another one", () => {
    expect(create({ name: "Größe & JSON → YAML" }).id).toBe("gro-e-json-yaml");
    expect(create({ name: "Größe", id: "size", package: "sizes" })).toMatchObject({
      id: "size",
      newPackage: "@devkit/tools-sizes",
    });
  });

  it.each<[string, Partial<NewTool>, RegExp]>([
    ["a name with MDX in it", { name: "A {b}" }, /The name must/],
    ["a name that is too long", { name: "a".repeat(61) }, /The name must/],
    ["a name without Latin letters", { name: "Привет" }, /Set one with --id/],
    ["an id with a path", { id: "../tool" }, /must be kebab-case/],
    ["a package with a path", { package: "../json" }, /must be kebab-case/],
    ["a long description", { description: "a".repeat(161) }, /at most 160/],
    ["an id whose texts exist", { id: "base64" }, /already has texts named "base64"/],
  ])("rejects %s and changes nothing", (_, tool, message) => {
    const before = snapshot();
    expect(() => create(tool)).toThrow(message);
    expect(snapshot()).toEqual(before);
  });

  it("never overwrites a file", () => {
    create();
    cpSync(join(repository, "apps/web/messages/en.json"), join(root, "apps/web/messages/en.json"));
    const before = snapshot();
    expect(() => create()).toThrow(/already exist:\n- packages\/tools-utils\/src\/generated-tool/);
    expect(snapshot()).toEqual(before);
  });
});
