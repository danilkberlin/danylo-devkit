import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { flattenDocs, readDocs } from "@/lib/docs/source";
import { findToolDoc, getSection } from "@/lib/docs/tool-docs";

import { execute, WORKER_THRESHOLD } from "./execute";
import { settingsStore } from "./settings";

const pages = flattenDocs(readDocs(join(process.cwd(), "content/docs")));
const page = findToolDoc(pages, "json-to-types");
if (!page) throw new Error("JSON to Types has no documentation");

const examples = (section: "Input examples" | "Output examples") =>
  [...getSection(page, section).matchAll(/```(?:json|ts)\n(.*?)```/gs)].map(
    (match) => match[1] ?? "",
  );

describe("JSON to Types documentation", () => {
  it("shows the real output for its example", () => {
    const [text = ""] = examples("Input examples");
    const outputs = (["typescript", "zod"] as const).map((target) => {
      const result = execute({ ...settingsStore.defaults, target, text, rootName: "Order" });
      return result.ok ? result.value : result.error.message;
    });
    expect(examples("Output examples")).toEqual(outputs);
  });

  it("gives the length from which the tool works in the background", () => {
    const length = WORKER_THRESHOLD.toLocaleString("en");
    expect(getSection(page, "Limitations")).toContain(`From ${length} characters on`);
  });
});
