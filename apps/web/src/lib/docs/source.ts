import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

import { type Frontmatter, parseFrontmatter } from "./frontmatter";

export interface DocPage extends Frontmatter {
  /** Path segments after `/docs`; empty for the start page. */
  slug: string[];
  href: string;
  /** MDX without the frontmatter. */
  body: string;
  /** For error messages. */
  file: string;
}

/** A page and the pages below it. */
export interface DocNode {
  page: DocPage;
  children: DocNode[];
}

const PAGE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*\.mdx$/;
const INDEX = "index.mdx";

/**
 * Reads the docs from a folder: `index.mdx` is the folder's own page, the other files and
 * folders are the pages below it. Any problem throws, which fails the build.
 */
export function readDocs(directory: string, slug: string[] = []): DocNode {
  const entries = readdirSync(directory, { withFileTypes: true });
  if (!entries.some((entry) => entry.name === INDEX)) {
    throw new Error(`${directory}: no ${INDEX}. Every docs folder needs one.`);
  }

  const children = entries
    .filter((entry) => entry.name !== INDEX)
    .map((entry): DocNode => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return readDocs(path, [...slug, entry.name]);
      if (!PAGE_NAME.test(entry.name)) {
        throw new Error(`${path}: docs files need kebab-case names that end with .mdx.`);
      }
      return { page: readPage(path, [...slug, basename(entry.name, ".mdx")]), children: [] };
    })
    .toSorted(
      (a, b) => a.page.order - b.page.order || a.page.title.localeCompare(b.page.title, "en"),
    );
  return { page: readPage(join(directory, INDEX), slug), children };
}

function readPage(file: string, slug: string[]): DocPage {
  const { frontmatter, body } = parseFrontmatter(readFileSync(file, "utf8"), file);
  return { ...frontmatter, slug, href: ["/docs", ...slug].join("/"), body, file };
}

/** All pages, in sidebar order. */
export function flattenDocs({ page, children }: DocNode): DocPage[] {
  return [page, ...children.flatMap(flattenDocs)];
}
