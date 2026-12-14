import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { type ChangeType, diffJson, type DiffOptions, type Place } from "@devkit/tools-json";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

import messages from "../../../messages/en.json";
import { splitPaths } from "./settings";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "json-diff");
if (!page) throw new Error("JSON Diff has no documentation");

/** Cells of the table rows in a section, without the marks for code. */
const rows = (section: Parameters<typeof getSection>[1]) =>
  [...getSection(page, section).matchAll(/^\| (.+) \|$/gm)].map(([, row = ""]) =>
    row.split(" | ").map((cell) => cell.trim().replace(/^`(.*)`$/, "$1")),
  );

const LABELS: Record<ChangeType, string> = {
  added: messages.jsonDiff.added,
  removed: messages.jsonDiff.removed,
  changed: messages.jsonDiff.changed,
  "type-changed": messages.jsonDiff.typeChanged,
  moved: messages.jsonDiff.moved,
};

function compare(left: string, right: string, options?: DiffOptions) {
  const result = diffJson(left, right, options);
  if (!result.ok) throw new Error(result.error.message);
  return result.value.changes;
}

describe("JSON Diff documentation", () => {
  it("shows the real changes between its examples", () => {
    const [left = "", right = ""] = [
      ...getSection(page, "Input examples").matchAll(/```json\n(.*?)\n```/gs),
    ].map(([, code]) => code);
    const text = (source: string, place: Place | null) =>
      place ? source.slice(place.start, place.end) : "";

    // Without the header and the line below it.
    expect(rows("Output examples").slice(2)).toEqual(
      compare(left, right).map((change) => [
        LABELS[change.type],
        (change.right ?? change.left)?.path,
        text(left, change.left),
        text(right, change.right),
      ]),
    );
  });

  it("names the kinds of changes and the options as the tool does", () => {
    const kinds = rows("What it does").map(([name]) => name);
    expect(kinds.slice(2)).toEqual(Object.values(LABELS));

    const { arraysLcs, arraysKey, arraysIndex } = messages.jsonDiff;
    const options = rows("Supported operations").map(([name]) => name);
    expect(options).toEqual(expect.arrayContaining([arraysLcs, arraysKey, arraysIndex]));
  });

  describe("ignored paths", () => {
    const document = (value: number) =>
      JSON.stringify({
        updatedAt: value,
        created_at: value,
        meta: { id: value, tag: value },
        users: [{ id: value, meta: { id: value } }],
        headers: { "a.b": value, a: value },
      });
    const all = compare(document(1), document(2)).map(({ left }) => left?.path);

    const examples: [string, string[]][] = [
      ["updatedAt", ["$.updatedAt"]],
      ["*_at", ["$.created_at"]],
      ["meta.id", ["$.meta.id", "$.users[0].meta.id"]],
      ["$.users[*].id", ["$.users[0].id"]],
      ["$.meta.**", ["$.meta.id", "$.meta.tag"]],
      ["$.headers['a.b']", ["$.headers['a.b']"]],
    ];

    it("checks every documented example", () => {
      const start = rows("Supported operations").findIndex(([name]) => name === "Example");
      const documented = rows("Supported operations").slice(start + 2);
      expect(documented.map(([pattern]) => pattern)).toEqual(examples.map(([pattern]) => pattern));
    });

    it.each(examples)("leaves out what %s says", (pattern, ignored) => {
      const changes = compare(document(1), document(2), { ignore: splitPaths(pattern) });
      const paths = changes.map(({ left }) => left?.path);
      expect(all.filter((path) => !paths.includes(path))).toEqual(ignored);
    });
  });

  it("shows the real message for an ignored path that is not valid", () => {
    const [problem = "", message] = rows("Error handling").at(-1) ?? [];
    const pattern = /`(.+)`/.exec(problem)?.[1] ?? "";
    expect(diffJson("1", "2", { ignore: [pattern] })).toMatchObject({
      ok: false,
      error: { source: "ignore", message },
    });
  });
});
