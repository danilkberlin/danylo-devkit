import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";
import { parse } from "yaml";

import { bugReportUrl, describeBrowser, featureRequestUrl } from "./issue-url";

const tool = { id: "json-formatter", name: "JSON Formatter" };
const FIREFOX = "Mozilla/5.0 (X11; Linux x86_64; rv:159.0) Gecko/20100101 Firefox/159.0";

describe("describeBrowser", () => {
  const webkit = "AppleWebKit/537.36 (KHTML, like Gecko)";

  it.each([
    [FIREFOX, "Firefox 159, Linux"],
    [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${webkit} Chrome/150.0.0.0 Safari/537.36`,
      "Chrome 150, Windows",
    ],
    [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${webkit} Chrome/150.0.0.0 Safari/537.36 Edg/150.0.0.0`,
      "Edge 150, Windows",
    ],
    [
      `Mozilla/5.0 (Linux; Android 10; K) ${webkit} Chrome/150.0.0.0 Mobile Safari/537.36`,
      "Chrome 150, Android",
    ],
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15",
      "Safari 26.1, macOS",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/150.0.0.0 Mobile/15E148 Safari/604.1",
      "Chrome 150, iOS",
    ],
    ["", ""],
    ["curl/8", ""],
  ])("reads %s", (userAgent, expected) => {
    expect(describeBrowser(userAgent)).toBe(expected);
  });
});

/** The ids of the fields in an issue form. */
function formFields(file: string): string[] {
  const path = join(process.cwd(), "../../.github/ISSUE_TEMPLATE", file);
  const form = parse(readFileSync(path, "utf8")) as { body: { id?: string }[] };
  return form.body.flatMap(({ id }) => id ?? []);
}

describe("issue links", () => {
  it("fill in the tool, the version and the browser, and nothing else", () => {
    const { searchParams } = new URL(bugReportUrl(tool, FIREFOX));

    expect(Object.fromEntries(searchParams)).toEqual({
      template: "bug_report.yml",
      title: "JSON Formatter: ",
      tool: "JSON Formatter (json-formatter)",
      version: "dev",
      environment: "Firefox 159, Linux",
    });
  });

  it("work without a tool and with an unknown browser", () => {
    const { searchParams } = new URL(bugReportUrl(undefined, ""));

    expect([...searchParams.keys()]).toEqual(["template", "version"]);
  });

  it.each([bugReportUrl(tool, FIREFOX), featureRequestUrl(tool)])(
    "use fields that the form has: %s",
    (href) => {
      const { template, title, ...fields } = Object.fromEntries(new URL(href).searchParams);

      expect(title).toBe("JSON Formatter: ");
      expect(formFields(template ?? "")).toEqual(expect.arrayContaining(Object.keys(fields)));
    },
  );
});
