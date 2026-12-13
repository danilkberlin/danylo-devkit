import type { ArrayStrategy } from "@devkit/tools-json";

import { createToolSettings } from "@/lib/tool-settings";

export interface Settings {
  arrays: ArrayStrategy;
  ignoreOrder: boolean;
}

export const ARRAY_STRATEGIES = ["lcs", "key", "index"] as const satisfies readonly ArrayStrategy[];

/** The key and the ignored paths are not saved: they can say something about the user's data. */
export const settingsStore = createToolSettings<Settings>(
  "json-diff",
  { arrays: "lcs", ignoreOrder: false },
  {
    arrays: (value) => ARRAY_STRATEGIES.some((strategy) => strategy === value),
    ignoreOrder: (value) => typeof value === "boolean",
  },
);

/** Splits the list of ignored paths at commas, except for those in quoted keys. */
export function splitPaths(text: string): string[] {
  const paths = text.match(/(?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|[^,])+/g) ?? [];
  return paths.map((path) => path.trim()).filter((path) => path !== "");
}
