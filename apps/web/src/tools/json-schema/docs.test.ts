import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { MAX_TREE_NODES, MAX_VIOLATIONS, validateJson } from "@devkit/tools-json";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

import { generate } from "./generate";
import { settingsStore } from "./settings";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "json-schema");
if (!page) throw new Error("JSON Schema has no documentation");

const codeBlock = (section: "Input examples" | "Output examples") =>
  /```json\n(.*?)```/s.exec(getSection(page, section))?.[1] ?? "";

describe("JSON Schema documentation", () => {
  it("shows the real schema for its example", () => {
    const text = codeBlock("Input examples");
    const result = generate({ ...settingsStore.defaults, text, title: "" });
    // Prettier writes short lists in the documentation on one line.
    expect(result.ok && JSON.parse(result.value)).toEqual(JSON.parse(codeBlock("Output examples")));
  });

  it("shows the real problems of its example", () => {
    const section = getSection(page, "Output examples");
    const data = /problems in `(.*?)`/.exec(section)?.[1] ?? "";
    const rows = [...section.matchAll(/^\| `(\$.*?)` *\| (.*?) *\|$/gm)];
    const result = validateJson(data, codeBlock("Output examples"));
    expect(rows).not.toHaveLength(0);
    expect(
      result.ok && result.value.violations.map(({ path, message }) => [path, message]),
    ).toEqual(rows.map(([, path, message]) => [path, message]));
  });

  it("lists the real messages for a wrong schema", () => {
    const section = getSection(page, "Error handling");
    const schemas = [
      { $schema: "http://json-schema.org/draft-07/schema#" },
      { $ref: "#/$defs/a" },
      { pattern: "[" },
      { $ref: "#" },
    ];
    for (const schema of schemas) {
      const result = validateJson("1", JSON.stringify(schema));
      const message = result.ok ? "" : result.error.message.replace(/“.*?”/, "“…”");
      expect(section).toContain(`| ${message} `);
    }
  });

  it("gives the real limits", () => {
    const section = getSection(page, "Limitations");
    expect(section).toContain(`first ${MAX_VIOLATIONS.toLocaleString("en")} problems`);
    expect(section).toContain(`at most ${MAX_TREE_NODES.toLocaleString("en")} values`);
  });
});
