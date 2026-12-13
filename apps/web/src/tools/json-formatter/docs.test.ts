import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { formatJson, minifyJson } from "@devkit/tools-json";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "json-formatter");
if (!page) throw new Error("The JSON Formatter has no documentation");

/** The code blocks of a section. */
const examples = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```json\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

/** Rows of the error table: the input and the message. */
const errors = [...getSection(page, "Error handling").matchAll(/^\| `(.+?)` +\| (.+?) +\|$/gm)].map(
  ([, input = "", message = ""]): [string, string] => [input, message],
);

describe("JSON Formatter documentation", () => {
  it("shows the real output for its examples", () => {
    const [toFormat = "", toMinify = ""] = examples("Input examples");

    expect([
      formatJson(toFormat, { indent: 2 }),
      minifyJson(toMinify, { sortKeys: true }),
    ]).toMatchObject(examples("Output examples").map((value) => ({ ok: true, value })));
  });

  it("lists errors", () => {
    expect(errors.length).toBeGreaterThan(0);
  });

  it.each(errors)("shows the real message for %s", (input, message) => {
    expect(formatJson(input)).toMatchObject({ ok: false, error: { message } });
  });
});
