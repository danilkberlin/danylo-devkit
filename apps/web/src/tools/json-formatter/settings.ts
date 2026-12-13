import type { Indent } from "@devkit/tools-json";

import { createToolSettings } from "@/lib/tool-settings";

export interface Settings {
  indent: Indent;
  sortKeys: boolean;
}

export const INDENTS = [2, 4, "tab"] as const satisfies readonly Indent[];

export const settingsStore = createToolSettings<Settings>(
  "json-formatter",
  { indent: 2, sortKeys: false },
  {
    indent: (value) => INDENTS.some((indent) => indent === value),
    sortKeys: (value) => typeof value === "boolean",
  },
);
