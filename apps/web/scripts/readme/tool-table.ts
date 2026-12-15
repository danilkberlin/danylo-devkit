import { categories } from "../../src/registry/categories.ts";
import type { ToolManifest } from "../../src/registry/manifest.ts";

const START = "<!-- tools:start, written by `pnpm readme` -->";
const END = "<!-- tools:end -->";

/** Characters that Markdown would read as formatting, HTML or the end of a cell. */
const escape = (text: string) => text.replace(/[\\`*_[\]<|]/g, "\\$&");

/** A Markdown table of the tools, by category and name. Aligned like Prettier does it. */
export function toolTable(tools: readonly ToolManifest[]): string {
  const rows = categories.flatMap((category) =>
    tools
      .filter((tool) => tool.category === category.slug)
      .toSorted((a, b) => a.name.localeCompare(b.name, "en"))
      .map(({ slug, name, description }) => [
        `[${escape(name)}](apps/web/content/docs/tools/${slug}.mdx)`,
        category.name,
        escape(description),
      ]),
  );
  const table = [["Tool", "Category", "What it does"], ...rows];
  const widths = [0, 1, 2].map((column) =>
    Math.max(...table.map((cells) => cells[column]?.length ?? 0)),
  );
  const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
  const [header = "", ...body] = table.map((cells) =>
    line(cells.map((cell, column) => cell.padEnd(widths[column] ?? 0))),
  );
  return [header, line(widths.map((width) => "-".repeat(width))), ...body].join("\n");
}

/** Replaces what is between the markers of the README. */
export function updateReadme(readme: string, tools: readonly ToolManifest[]): string {
  const start = readme.indexOf(START);
  const end = readme.indexOf(END);
  if (start === -1 || end < start) {
    throw new Error(`README.md needs the lines "${START}" and "${END}", in this order.`);
  }
  const before = readme.slice(0, start + START.length);
  return `${before}\n\n${toolTable(tools)}\n\n${readme.slice(end)}`;
}
