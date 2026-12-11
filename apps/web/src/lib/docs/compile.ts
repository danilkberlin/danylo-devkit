import { evaluate } from "@mdx-js/mdx";
import rehypeShiki, { type RehypeShikiOptions } from "@shikijs/rehype";
import type { Element, ElementContent, Root } from "hast";
import type { MDXContent } from "mdx/types";
import * as runtime from "react/jsx-runtime";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { createCssVariablesTheme } from "shiki";

export interface Heading {
  id: string;
  text: string;
  level: 2 | 3;
}

const shikiOptions: RehypeShikiOptions = {
  // Colors are the `--shiki-*` variables in `styles/prose.css`, so they follow the theme.
  theme: createCssVariablesTheme({ fontStyle: false }),
  // Loads only the languages that the docs use. Unknown ones fail the build.
  langs: [],
  lazy: true,
  transformers: [
    {
      pre(node) {
        // For the copy button, see `CodeBlock`.
        node.properties["data-code"] = this.source;
      },
    },
  ],
};

/** Compiles MDX to a component and collects its headings. Runs only while building. */
export async function compileMdx(
  source: string,
  file: string,
): Promise<{ Content: MDXContent; headings: Heading[] }> {
  const headings: Heading[] = [];
  try {
    const { default: Content } = await evaluate(source, {
      ...runtime,
      remarkPlugins: [remarkGfm],
      rehypePlugins: [rehypeSlug, [collectHeadings, headings], [rehypeShiki, shikiOptions]],
    });
    return { Content, headings };
  } catch (error) {
    throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    });
  }
}

/** Rehype plugin, after `rehypeSlug`: fills `headings` for the table of contents. */
function collectHeadings(headings: Heading[]) {
  return (tree: Root) => {
    for (const node of tree.children) {
      if (node.type !== "element") continue;
      if (node.tagName === "h1") {
        throw new Error("The page title comes from the frontmatter. Start sections with ##.");
      }
      if (node.tagName === "h2" || node.tagName === "h3") {
        headings.push({
          id: String(node.properties.id),
          text: textOf(node),
          level: node.tagName === "h2" ? 2 : 3,
        });
      }
    }
  };
}

function textOf(node: Element | ElementContent): string {
  if (node.type === "text") return node.value;
  return "children" in node ? node.children.map((child) => textOf(child as Element)).join("") : "";
}
