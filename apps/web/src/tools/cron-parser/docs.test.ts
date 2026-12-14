import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { type CronDialect, describeCron, parseCron } from "@devkit/tools-devops";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "cron-parser");
if (!page) throw new Error("The Cron Expression Parser has no documentation");

const codeBlocks = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```\w+\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

function describeText(text: string, dialect: CronDialect): string {
  const result = parseCron(text, dialect);
  if (!result.ok) throw new Error(result.error.message);
  return describeCron(result.value);
}

/** Rows of the error table: the input and the message. */
const errors = [...getSection(page, "Error handling").matchAll(/^\| `(.+?)` +\| (.+?) +\|$/gm)].map(
  ([, input = "", message = ""]): [string, string] => [input, message],
);

/** The characters that only Quartz has, each with an example. */
const special = [
  ...getSection(page, "Supported operations").matchAll(/^\| `(.)` +\| `(.+?)` +\|/gm),
].map(([, , example = ""]) => example);

describe("Cron Expression Parser documentation", () => {
  it("shows the real output for its examples", () => {
    const [unix = "", quartz = ""] = codeBlocks("Input examples");
    expect([describeText(unix, "unix"), describeText(quartz, "quartz")]).toEqual(
      codeBlocks("Output examples"),
    );
  });

  it("names only characters that work in Quartz", () => {
    expect(special).toHaveLength(5);
    for (const example of special) {
      const isWeekday = /^[A-Z]{3}/.test(example);
      const days = isWeekday ? `? * ${example}` : `${example} * ${example === "?" ? "*" : "?"}`;
      expect(() => describeText(`0 0 0 ${days}`, "quartz")).not.toThrow();
    }
  });

  it("lists errors", () => {
    expect(errors).toHaveLength(4);
  });

  it.each(errors)("shows the real message for %s", (input, message) => {
    expect(parseCron(input, "unix")).toMatchObject({ ok: false, error: { message } });
  });
});
