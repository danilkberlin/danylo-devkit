import { defineTool } from "@/registry/manifest";

export const regexTester = defineTool({
  id: "regex-tester",
  slug: "regex-tester",
  name: "Regex Tester",
  description:
    "Test JavaScript regular expressions live: see matches and groups, replace and split, and read what each part means.",
  category: "utilities",
  tags: ["regex", "regexp", "pattern"],
  keywords: [
    "regular expression",
    "regex101",
    "match",
    "replace",
    "split",
    "groups",
    "capture",
    "lookahead",
    "lookbehind",
    "explain",
    "cheat sheet",
    "backtracking",
  ],
  icon: "regex",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-20",
  related: ["url-encoder"],
});
