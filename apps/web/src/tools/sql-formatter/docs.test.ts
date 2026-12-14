import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { dialectName, formatSql, minifySql, SQL_DIALECTS } from "@devkit/tools-sql";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "sql-formatter");
if (!page) throw new Error("The SQL Formatter has no documentation");

const examples = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```sql\n(.*?)\n```/gs)].map((match) => match[1] ?? "");

/** Rows of the error table: the input and the message, in which MDX needs `\{` for `{`. */
const errors = [...getSection(page, "Error handling").matchAll(/^\| `(.+?)` +\| (.+?) +\|$/gm)].map(
  ([, input = "", message = ""]): [string, string] => [input, message.replaceAll("\\{", "{")],
);

describe("SQL Formatter documentation", () => {
  it("shows the real output for its examples", () => {
    const [toFormat = "", toMinify = ""] = examples("Input examples");
    const [formatted, minified] = examples("Output examples");
    expect(formatSql(toFormat, { keywordCase: "upper" })).toMatchObject({ value: formatted });
    expect(minifySql(toMinify, { stripComments: true })).toMatchObject({ value: minified });
  });

  it("lists all dialects", () => {
    const list = SQL_DIALECTS.map(dialectName)
      .join(", ")
      .replace(/, ([^,]+)$/, " and $1");
    expect(getSection(page, "Supported operations")).toContain(`The dialects are ${list}.`);
  });

  it("lists errors", () => {
    expect(errors).toHaveLength(5);
  });

  it.each(errors)("shows the real message for %s", (input, message) => {
    expect(formatSql(input)).toMatchObject({ ok: false, error: { message } });
  });
});
