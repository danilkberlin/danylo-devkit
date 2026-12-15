import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { parseEnv } from "@devkit/tools-devops";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

import messages from "../../../messages/en.json";
import { compareFiles, type Status } from "./compare-files";
import { MAX_ROWS } from "./comparison-table";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "env-diff");
if (!page) throw new Error("Environment Diff has no documentation");

/** Cells of the table rows in a section, without the header and the marks for code. */
const rows = (section: Parameters<typeof getSection>[1]) =>
  [...getSection(page, section).matchAll(/^\| (.+) \|$/gm)]
    .slice(2)
    .map(([, row = ""]) => row.split(" | ").map((cell) => cell.trim().replace(/^`(.*)`$/, "$1")));

describe("Environment Diff documentation", () => {
  it("shows the real comparison of its examples", () => {
    const [left = "", right = ""] = [
      ...getSection(page, "Input examples").matchAll(/```dotenv\n(.*?)\n```/gs),
    ].map(([, code]) => code);
    const result = compareFiles({ left, right }, { namesOnly: false });
    if (!result.ok) throw new Error(result.error.message);

    expect(rows("Output examples")).toEqual(
      result.value.rows.map(({ name, status }) => [name, messages.envDiff[status]]),
    );
  });

  it("names the statuses and the options as the tool does", () => {
    const statuses: Status[] = ["missing", "extra", "different", "same", "inBoth"];
    expect(rows("What it does").map(([name]) => name)).toEqual(
      statuses.map((status) => messages.envDiff[status]),
    );
    const { namesOnly, onlyDifferences, showValues, swap } = messages.envDiff;
    expect(rows("Supported operations").map(([name]) => name)).toEqual([
      namesOnly,
      onlyDifferences,
      showValues,
      swap,
    ]);
    expect(getSection(page, "Limitations")).toContain(
      `at most ${MAX_ROWS.toLocaleString("en")} variables`,
    );
  });

  it.each(rows("Error handling"))("shows the real message for %s", (line = "", message) => {
    const result = parseEnv(line);
    expect(result.ok && result.warnings.map((warning) => warning.message)).toEqual([message]);
  });
});
