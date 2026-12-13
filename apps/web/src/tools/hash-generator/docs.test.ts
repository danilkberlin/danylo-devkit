import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  compareHash,
  formatHash,
  hashText,
  type HmacKey,
  type KeyEncoding,
} from "@devkit/tools-security";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "hash-generator");
if (!page) throw new Error("The Hash Generator has no documentation");

const codeBlocks = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```\w+\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

/** Rows of the error table: the key's format, the key and the message. */
const errors = [
  ...getSection(page, "Error handling").matchAll(
    /^\| (Text|Hex|Base64) +\| (?:`(.+?)`|\(none\)) +\| (.+?) +\|$/gm,
  ),
].map(([, format = "", text = "", message = ""]): [HmacKey, string] => [
  { text, encoding: format.toLowerCase() as KeyEncoding },
  message,
]);

const algorithms = ["SHA-256"] as const;

describe("Hash Generator documentation", () => {
  it("shows the real output for its examples", () => {
    const [text = "", line = ""] = codeBlocks("Input examples");
    const result = hashText(text, { algorithms });
    if (!result.ok) throw new Error(result.error.message);

    expect(
      result.value.flatMap(({ bytes }) => [formatHash(bytes, "hex"), formatHash(bytes, "base64")]),
    ).toEqual(codeBlocks("Output examples"));
    expect(compareHash(line, result.value)).toEqual({ status: "match", algorithm: "SHA-256" });
  });

  it("lists errors", () => {
    expect(errors).toHaveLength(3);
  });

  it.each(errors)("shows the real message for %j", (key, message) => {
    expect(hashText("", { algorithms, key })).toMatchObject({ ok: false, error: { message } });
  });
});
