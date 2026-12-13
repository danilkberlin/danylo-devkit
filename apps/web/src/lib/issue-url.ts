import type { ToolManifest } from "@/registry/manifest";
import { siteConfig } from "@/site.config";

/** Set in `next.config.ts` from `package.json`. */
const VERSION = process.env.NEXT_PUBLIC_VERSION ?? "dev";

// The first match wins: Edge also calls itself Chrome, and every browser Safari.
const BROWSERS = [
  ["Edge", /\bEdg(?:e|A|iOS)?\/(\d+)/],
  ["Opera", /\bOPR\/(\d+)/],
  ["Firefox", /\b(?:Firefox|FxiOS)\/(\d+)/],
  ["Chrome", /\b(?:Chrome|CriOS)\/(\d+)/],
  ["Safari", /\bVersion\/(\d+(?:\.\d+)?).* Safari\//],
] as const;

const SYSTEMS = [
  ["Windows", /Windows/],
  ["Android", /Android/],
  ["iOS", /iPhone|iPad/],
  ["macOS", /Mac OS X/],
  ["ChromeOS", /CrOS/],
  ["Linux", /Linux/],
] as const;

/** Browser with its version, and the system: `Firefox 159, Linux`. Empty when unknown. */
export function describeBrowser(userAgent: string): string {
  const browser = BROWSERS.map(([name, pattern]) => {
    const version = pattern.exec(userAgent)?.[1];
    return version && `${name} ${version}`;
  }).find(Boolean);
  const system = SYSTEMS.find(([, pattern]) => pattern.test(userAgent))?.[0];
  return [browser, system].filter(Boolean).join(", ");
}

type IssueTool = Pick<ToolManifest, "id" | "name">;

/** The names of the parameters are the ids of the fields in `.github/ISSUE_TEMPLATE`. */
function formUrl(base: string, tool: IssueTool | undefined, fields: Record<string, string>) {
  const url = new URL(base);
  if (tool) {
    url.searchParams.set("title", `${tool.name}: `);
    url.searchParams.set("tool", `${tool.name} (${tool.id})`);
  }
  for (const [id, value] of Object.entries(fields)) {
    if (value) url.searchParams.set(id, value);
  }
  return url.href;
}

/**
 * The bug form, filled in with the tool, the version of the site and the browser. These
 * are all it may contain: issues are public, so never add user input, error messages or
 * the address of the page.
 */
export function bugReportUrl(tool: IssueTool | undefined, userAgent: string): string {
  return formUrl(siteConfig.reportBugUrl, tool, {
    version: VERSION,
    environment: describeBrowser(userAgent),
  });
}

/** The form for ideas, filled in with the tool. */
export function featureRequestUrl(tool: IssueTool): string {
  return formUrl(siteConfig.requestFeatureUrl, tool, {});
}
