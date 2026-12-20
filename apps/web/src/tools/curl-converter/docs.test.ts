import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { generateCode, parseCurl } from "@devkit/tools-http";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "curl-converter");
if (!page) throw new Error("The cURL Converter has no documentation");

const codeBlocks = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```\w+\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

/** Rows of the first table of errors: the command and the message. */
const [errorTable = ""] = getSection(page, "Error handling").split("Options that");
const errors = [...errorTable.matchAll(/^\| `(.+?)` +\| (.+?) +\|$/gm)].map(
  ([, command = "", message = ""]): [string, string] => [command, message],
);

describe("cURL Converter documentation", () => {
  it("shows the real output for its example", () => {
    const [command = ""] = codeBlocks("Input examples");
    const [python, note] = codeBlocks("Output examples");
    const result = parseCurl(command);
    if (!result.ok) throw new Error(result.error.message);
    expect(generateCode(result.value, "python")).toBe(`${python}\n`);
    expect(result.warnings.map(({ message }) => message)).toEqual([note]);
  });

  it("lists errors", () => {
    expect(errors).toHaveLength(5);
  });

  it.each(errors)("shows the real message for %s", (command, message) => {
    expect(parseCurl(command)).toMatchObject({ ok: false, error: { message } });
  });
});
