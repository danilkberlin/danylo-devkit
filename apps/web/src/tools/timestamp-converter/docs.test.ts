import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { parseTime, toIso, toUnix } from "@devkit/tools-utils";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "timestamp-converter");
if (!page) throw new Error("The Timestamp Converter has no documentation");

const codeBlocks = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```\w+\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

const options = { timeZone: "UTC" };

function read(text: string): bigint {
  const result = parseTime(text, options);
  if (!result.ok) throw new Error(result.error.message);
  return result.value.ns;
}

/** Rows of the error table: the input and the message. */
const errors = [...getSection(page, "Error handling").matchAll(/^\| `(.+?)` +\| (.+?) +\|$/gm)].map(
  ([, input = "", message = ""]): [string, string] => [input, message],
);

/** The examples of the supported formats. */
const formats = [
  ...getSection(page, "Supported operations").matchAll(/^\| [A-Z][\w ]+? +\| (`.+) +\|$/gm),
].flatMap(([, cell = ""]) => [...cell.matchAll(/`(.+?)`/g)].map((match) => match[1] ?? ""));

describe("Timestamp Converter documentation", () => {
  it("shows the real output for its examples", () => {
    const [unix = "", mail = ""] = codeBlocks("Input examples");
    expect([toIso(read(unix), "UTC"), toUnix(read(mail), "s")]).toEqual(
      codeBlocks("Output examples"),
    );
  });

  it("names only formats that can be read", () => {
    expect(formats).toHaveLength(5);
    for (const example of formats) expect(() => read(example)).not.toThrow();
  });

  it("lists errors", () => {
    expect(errors).toHaveLength(4);
  });

  it.each(errors)("shows the real message for %s", (input, message) => {
    expect(parseTime(input, options)).toMatchObject({ ok: false, error: { message } });
  });
});
