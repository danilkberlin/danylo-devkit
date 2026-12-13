import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { decodeUrl, encodeUrl, parseUrl } from "@devkit/tools-utils";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "url-encoder");
if (!page) throw new Error("The URL Encoder has no documentation");

const codeBlocks = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```\w+\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

/** Rows of the error table: the input and the message. */
const errors = [...getSection(page, "Error handling").matchAll(/^\| `(.+?)` +\| (.+?) +\|$/gm)].map(
  ([, input = "", message = ""]): [string, string] => [input, message],
);

describe("URL Encoder documentation", () => {
  it("shows the real output for its examples", () => {
    const [text = "", form = ""] = codeBlocks("Input examples");
    const [encoded, decoded] = codeBlocks("Output examples");
    expect(encodeUrl(text, "component")).toMatchObject({ value: encoded });
    expect(decodeUrl(form, "form")).toMatchObject({ value: decoded });
  });

  it("lists errors", () => {
    expect(errors).toHaveLength(4);
  });

  it.each(errors)("shows the real message for %s", (input, message) => {
    expect(decodeUrl(input, "component")).toMatchObject({ ok: false, error: { message } });
    expect(parseUrl(`/${input}`)).toMatchObject({ ok: true, warnings: [{ message }] });
  });
});
