// @vitest-environment node
import { describe, expect, it } from "vitest";

import { makeTool } from "@/test/tool";

import { toolTable, updateReadme } from "./tool-table";

const tools = [
  makeTool("uuid", { name: "UUID", category: "security", description: "Makes UUIDs." }),
  makeTool("json-b", { name: "B", description: "Reads a | b." }),
  makeTool("json-a", { name: "A", description: "Reads A." }),
];

describe("toolTable", () => {
  it("lists the tools by category and name", () => {
    expect(toolTable(tools)).toBe(
      [
        "| Tool                                         | Category | What it does  |",
        "| -------------------------------------------- | -------- | ------------- |",
        "| [A](apps/web/content/docs/tools/json-a.mdx)  | JSON     | Reads A.      |",
        "| [B](apps/web/content/docs/tools/json-b.mdx)  | JSON     | Reads a \\| b. |",
        "| [UUID](apps/web/content/docs/tools/uuid.mdx) | Security | Makes UUIDs.  |",
      ].join("\n"),
    );
  });
});

describe("updateReadme", () => {
  const readme =
    "# Title\n\n<!-- tools:start, written by `pnpm readme` -->\n\nold\n\n<!-- tools:end -->\n\nText\n";

  it("replaces only the table, and changes nothing the second time", () => {
    const updated = updateReadme(readme, tools);
    expect(updated).toBe(readme.replace("old", () => toolTable(tools)));
    expect(updateReadme(updated, tools)).toBe(updated);
  });

  it.each(["# Title", readme.replace("<!-- tools:end -->", "")])("needs both markers", (text) => {
    expect(() => updateReadme(text, tools)).toThrow("README.md needs the lines");
  });
});
