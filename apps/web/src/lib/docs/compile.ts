import { evaluate } from "@mdx-js/mdx";
import rehypeShiki, { type RehypeShikiOptions } from "@shikijs/rehype";
import type { ElementContent, Root } from "hast";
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

/** The text of a page from one heading to the next, for the search. */
export interface DocSection {
  /** Missing for the text before the first heading. */
  heading?: Heading;
  text: string;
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

/** Compiles MDX to a component and collects its headings and text. Runs only while building. */
export async function compileMdx(
  source: string,
  file: string,
): Promise<{ Content: MDXContent; headings: Heading[]; sections: DocSection[] }> {
  const sections: DocSection[] = [];
  try {
    const { default: Content } = await evaluate(source, {
      ...runtime,
      remarkPlugins: [remarkGfm],
      rehypePlugins: [rehypeSlug, [collectSections, sections], [rehypeShiki, shikiOptions]],
    });
    return { Content, headings: sections.flatMap(({ heading }) => heading ?? []), sections };
  } catch (error) {
    throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    });
  }
}

/** Rehype plugin, after `rehypeSlug`: fills `sections` for the table of contents and the search. */
function collectSections(sections: DocSection[]) {
  return (tree: Root) => {
    let section: DocSection = { text: "" };
    sections.push(section);
    for (const node of tree.children) {
      if (node.type === "element") {
        if (node.tagName === "h1") {
          throw new Error("The page title comes from the frontmatter. Start sections with ##.");
        }
        if (node.tagName === "h2" || node.tagName === "h3") {
          const heading: Heading = {
            id: String(node.properties.id),
            text: textOf(node),
            level: node.tagName === "h2" ? 2 : 3,
          };
          section = { heading, text: "" };
          sections.push(section);
          continue;
        }
      }
      section.text += `${textOf(node)} `;
    }
    for (const entry of sections) entry.text = entry.text.replace(/\s+/g, " ").trim();
  };
}

function textOf(node: Root["children"][number] | ElementContent): string {
  if (node.type === "text") return node.value;
  return "children" in node ? node.children.map((child) => textOf(child)).join("") : "";
}
