import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { analyzeHeaders, MAX_HEADERS_LENGTH, parseHeaders } from "@devkit/tools-http";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

import messages from "../../../messages/en.json";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "headers-analyzer");
if (!page) throw new Error("HTTP Headers Analyzer has no documentation");

/** Cells of the table rows in a section, without the header and the marks for code. */
const rows = (section: Parameters<typeof getSection>[1]) =>
  [...getSection(page, section).matchAll(/^\| (.+) \|$/gm)].slice(2).map(([, row = ""]) =>
    row.split(" | ").map((cell) =>
      cell
        .trim()
        .replace(/^`(.*)`$/, "$1")
        .replace("\\*", "*"),
    ),
  );

describe("HTTP Headers Analyzer documentation", () => {
  it("shows the real analysis of its example", () => {
    const [, example = ""] = /```http\n(.*?)\n```/s.exec(getSection(page, "Input examples")) ?? [];
    const parsed = parseHeaders(example);
    if (!parsed.ok) throw new Error(parsed.error.message);
    const { checks, grade, score } = analyzeHeaders(parsed.value);
    const { areas, status } = messages.headersAnalyzer;

    expect(rows("Output examples")).toEqual(
      checks.map((check) => [areas[check.area], status[check.status], check.title]),
    );
    expect(getSection(page, "Output examples")).toContain(
      `the grade ${grade}, with ${score} of 100`,
    );
  });

  it("names the results as the tool does", () => {
    expect(rows("What it does").map(([name]) => name)).toEqual(
      Object.values(messages.headersAnalyzer.status),
    );
    expect(getSection(page, "Limitations")).toContain(
      `at most ${(MAX_HEADERS_LENGTH / 1_000_000).toString()} million characters`,
    );
  });

  it.each(rows("Error handling"))("shows the real message for %s", (line = "", message) => {
    const result = parseHeaders(`Server: example\n${line}`);
    expect(result.ok && result.warnings.map((warning) => warning.message)).toEqual([message]);
  });
});
