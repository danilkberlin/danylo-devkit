// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { tools } from "@/registry/tools";

import { getDocPages } from ".";
import { compileMdx } from "./compile";
import { parseFrontmatter } from "./frontmatter";
import { flattenDocs, readDocs } from "./source";

const doc = (title: string, order?: number) =>
  `---\ntitle: ${title}\ndescription: About ${title}.\n${order === undefined ? "" : `order: ${order}\n`}---\n\nText.\n`;

describe("parseFrontmatter", () => {
  it("returns the fields and the body", () => {
    expect(parseFrontmatter(doc("Files", 5), "a.mdx")).toEqual({
      frontmatter: { title: "Files", description: "About Files.", order: 5 },
      body: "\nText.\n",
    });
  });

  it.each([
    ["no frontmatter", "Text", /a\.mdx: no frontmatter/],
    ["broken YAML", "---\ntitle: [\n---\n", /a\.mdx: the frontmatter is not valid YAML/],
    ["an empty block", "---\n\n---\n", /a\.mdx: invalid frontmatter/],
    ["a missing field", "---\ntitle: A\n---\n", /description/],
    ["an unknown field", "---\ntitle: A\ndescription: B\ntitel: C\n---\n", /titel/],
    ["a wrong type", "---\ntitle: A\ndescription: B\norder: first\n---\n", /order/],
  ])("rejects %s", (_, source, message) => {
    expect(() => parseFrontmatter(source, "a.mdx")).toThrow(message);
  });
});

describe("readDocs", () => {
  let root: string;
  const write = (path: string, content: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "devkit-docs-"));
    write("index.mdx", doc("Start"));
  });
  afterEach(() => {
    rmSync(root, { recursive: true });
  });

  it("builds the tree from folders, by order and then title", () => {
    write("zebra.mdx", doc("Zebra", 1));
    write("beta.mdx", doc("Beta"));
    write("alpha.mdx", doc("Alpha"));
    write("guides/index.mdx", doc("Guides", 2));
    write("guides/files.mdx", doc("Files"));

    expect(flattenDocs(readDocs(root)).map(({ href, title }) => [href, title])).toEqual([
      ["/docs", "Start"],
      ["/docs/zebra", "Zebra"],
      ["/docs/guides", "Guides"],
      ["/docs/guides/files", "Files"],
      ["/docs/alpha", "Alpha"],
      ["/docs/beta", "Beta"],
    ]);
  });

  it("rejects folders without an index and bad file names", () => {
    write("guides/files.mdx", doc("Files"));
    expect(() => readDocs(root)).toThrow(/guides: no index\.mdx/);

    write("guides/index.mdx", doc("Guides"));
    write("Read Me.md", "Text");
    expect(() => readDocs(root)).toThrow(/Read Me\.md: docs files need/);
  });
});

describe("compileMdx", () => {
  it("collects the headings with the ids of their anchors", async () => {
    const { headings } = await compileMdx("## Use `it`\n\n### Why\n\n#### Deep\n\n## Why", "a.mdx");

    expect(headings).toEqual([
      { id: "use-it", text: "Use it", level: 2 },
      { id: "why", text: "Why", level: 3 },
      { id: "why-1", text: "Why", level: 2 },
    ]);
  });

  it.each([
    ["a second page title", "# Title", /a\.mdx: The page title comes from the frontmatter/],
    ["broken MDX", "<Callout>", /a\.mdx: /],
    ["an unknown code language", "```nonsense\nx\n```", /a\.mdx: /],
  ])("rejects %s", async (_, source, message) => {
    await expect(compileMdx(source, "a.mdx")).rejects.toThrow(message);
  });
});

describe("content/docs", () => {
  it("has no broken links between our pages", () => {
    const pages = getDocPages();
    const known = new Set([
      ...pages.map(({ href }) => href),
      ...tools.map(({ slug }) => `/tools/${slug}`),
    ]);
    const broken = pages.flatMap(({ body, file }) =>
      [...body.matchAll(/\]\((\/[^)#]*)/g)]
        .map(([, href = ""]) => href)
        .filter((href) => !known.has(href))
        .map((href) => `${file}: ${href}`),
    );

    expect(broken).toEqual([]);
  });
});
