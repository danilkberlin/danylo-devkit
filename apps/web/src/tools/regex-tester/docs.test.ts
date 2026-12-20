import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { explainRegex, matchRegex, replaceRegex } from "@devkit/tools-utils";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "regex-tester");
if (!page) throw new Error("The Regex Tester has no documentation");

const codeBlocks = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```\w+\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

/** Rows of the error table: the pattern and the message. */
const errors = [...getSection(page, "Error handling").matchAll(/^\| `(.+?)` +\| (.+?) +\|$/gm)].map(
  ([, pattern = "", message = ""]): [string, string] => [pattern, message],
);

describe("Regex Tester documentation", () => {
  it("shows the real output for its examples", () => {
    const [pattern = "", text = "", replacement = ""] = codeBlocks("Input examples");
    const [output, explanation = ""] = codeBlocks("Output examples");
    expect(replaceRegex({ pattern, flags: "g", text, replacement })).toMatchObject({
      value: { output },
    });

    const rows = explanation.split("\n").map((row) => row.split(/ {2,}/));
    expect(
      explainRegex("^\\d+", "").map(({ text: part, description }) => [part, description]),
    ).toEqual(rows);
  });

  it("lists errors", () => {
    expect(errors).toHaveLength(4);
  });

  it.each(errors)("shows the real message for %s", (pattern, message) => {
    expect(matchRegex({ pattern, flags: "", text: "" })).toMatchObject({
      ok: false,
      error: { message },
    });
  });
});
