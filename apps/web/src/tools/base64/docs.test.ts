import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { decodeBase64, decodeUtf8, encodeBase64 } from "@devkit/tools-utils";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "base64");
if (!page) throw new Error("The Base64 tool has no documentation");

const codeBlocks = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```\w+\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

/** Rows of the error table: the input and the message. */
const errors = [...getSection(page, "Error handling").matchAll(/^\| `(.+?)` +\| (.+?) +\|$/gm)].map(
  ([, input = "", message = ""]): [string, string] => [input, message.replaceAll("\\", "")],
);

describe("Base64 documentation", () => {
  it("shows the real output for its examples", () => {
    const [text = "", dataUrl = ""] = codeBlocks("Input examples");
    const decoded = decodeBase64(dataUrl);
    if (!decoded.ok) throw new Error(decoded.error.message);

    expect([encodeBase64(new TextEncoder().encode(text)), decodeUtf8(decoded.value.bytes)]).toEqual(
      codeBlocks("Output examples"),
    );
  });

  it("lists errors", () => {
    expect(errors).toHaveLength(5);
  });

  it.each(errors)("shows the real message for %s", (input, message) => {
    expect(decodeBase64(input)).toMatchObject({ ok: false, error: { message } });
  });
});
