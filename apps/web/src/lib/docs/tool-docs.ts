import type { ToolManifest } from "@/registry/manifest";

import type { DocPage } from "./source";

/** The `##` sections of every page in `content/docs/tools`, in this order. */
export const TOOL_DOC_SECTIONS = [
  "Overview",
  "What it does",
  "How to use",
  "Supported operations",
  "Input examples",
  "Output examples",
  "Error handling",
  "Limitations",
  "Privacy & security",
  "FAQ",
  "Related tools",
] as const;

type Section = (typeof TOOL_DOC_SECTIONS)[number];

/** Splits MDX into its `##` sections. Lines inside code blocks are never headings. */
function splitSections(body: string): { title: string; body: string }[] {
  const sections: { title: string; body: string }[] = [];
  let fence = "";
  for (const line of body.split("\n")) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker && !fence) fence = marker;
    else if (marker?.startsWith(fence)) fence = "";

    // eslint-disable-next-line sonarjs/super-linear-regex -- runs on lines of our own docs at build time
    const title = fence ? undefined : /^## +(.+?) *$/.exec(line)?.[1];
    const last = sections.at(-1);
    if (title !== undefined) sections.push({ title, body: "" });
    else if (last) last.body += `${line}\n`;
  }
  return sections;
}

export function getSection(page: DocPage, title: Section): string {
  return (
    splitSections(page.body)
      .find((section) => section.title === title)
      ?.body.trim() ?? ""
  );
}

const isToolDoc = ({ slug }: DocPage) => slug.length === 2 && slug[0] === "tools";

export function findToolDoc(pages: readonly DocPage[], slug: string): DocPage | undefined {
  return pages.find((page) => isToolDoc(page) && page.slug[1] === slug);
}

/** Throws unless every tool has a page that follows the template, and every page a tool. */
export function checkToolDocs(pages: readonly DocPage[], tools: readonly ToolManifest[]): void {
  const problems = [
    ...tools
      .filter(({ slug }) => !findToolDoc(pages, slug))
      .map(({ slug }) => `content/docs/tools/${slug}.mdx is missing`),
    ...pages.filter(isToolDoc).flatMap((page) => {
      const { file, slug, body } = page;
      const sections = splitSections(body);
      const titles = sections.map(({ title }) => title);
      const missing = TOOL_DOC_SECTIONS.filter((title) => !titles.includes(title));
      const unknown = titles.filter((title) => !TOOL_DOC_SECTIONS.some((known) => known === title));
      const found = [
        ...(tools.some((tool) => tool.slug === slug[1]) ? [] : ["there is no such tool"]),
        ...missing.map((title) => `missing section "${title}"`),
        ...unknown.map((title) => `unknown section "${title}"`),
        ...sections
          .filter((section) => section.body.trim() === "")
          .map(({ title }) => `empty section "${title}"`),
      ];
      const inOrder = titles.join("\n") === TOOL_DOC_SECTIONS.join("\n");
      if (missing.length === 0 && unknown.length === 0 && !inOrder) {
        found.push("sections are repeated or in the wrong order");
      }
      return found.map((problem) => `${file}: ${problem}`);
    }),
  ];
  if (problems.length > 0) {
    throw new Error(`Invalid tool docs:\n${problems.map((p) => `- ${p}`).join("\n")}`);
  }
}
