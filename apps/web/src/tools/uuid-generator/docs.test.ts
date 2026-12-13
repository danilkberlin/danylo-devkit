import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { inspectUuid, NAMESPACES, nameUuids } from "@devkit/tools-security";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "uuid-generator");
if (!page) throw new Error("The UUID Generator has no documentation");

const codeBlocks = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```\w+\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

/** Rows of the error table: the input and the message. */
const errors = [...getSection(page, "Error handling").matchAll(/^\| `(.+?)` +\| (.+?) +\|$/gm)].map(
  ([, input = "", message = ""]): [string, string] => [input, message],
);

describe("UUID Generator documentation", () => {
  it("shows the real output for its examples", async () => {
    const [name = "", uuid = ""] = codeBlocks("Input examples");
    const [named, created = ""] = codeBlocks("Output examples");

    expect(await nameUuids(NAMESPACES.dns, name)).toMatchObject({ value: [named] });
    expect(inspectUuid(uuid)).toMatchObject({ value: { version: 7, time: Date.parse(created) } });
  });

  it("lists errors", () => {
    expect(errors.length).toBeGreaterThan(0);
  });

  it.each(errors)("shows the real message for %s", (input, message) => {
    expect(inspectUuid(input)).toMatchObject({ ok: false, error: { message } });
  });
});
