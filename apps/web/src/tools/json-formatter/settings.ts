import type { Indent } from "@devkit/tools-json";

import { createToolSettings } from "@/lib/tool-settings";

export const VIEWS = ["raw", "tree"] as const;
export type View = (typeof VIEWS)[number];

export interface Settings {
  indent: Indent;
  sortKeys: boolean;
  /** How the output is shown. */
  view: View;
}

export const INDENTS = [2, 4, "tab"] as const satisfies readonly Indent[];

export const settingsStore = createToolSettings<Settings>(
  "json-formatter",
  { indent: 2, sortKeys: false, view: "raw" },
  {
    indent: (value) => INDENTS.some((indent) => indent === value),
    sortKeys: (value) => typeof value === "boolean",
    view: (value) => VIEWS.some((view) => view === value),
  },
);
