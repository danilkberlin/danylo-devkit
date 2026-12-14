import type { TypeScriptOptions } from "@devkit/tools-json";

import { createToolSettings } from "@/lib/tool-settings";

export const TARGETS = ["typescript", "zod"] as const;
export type Target = (typeof TARGETS)[number];

export const DECLARATIONS = ["interface", "type"] as const;

export interface Settings extends Required<TypeScriptOptions> {
  target: Target;
  nullAsMissing: boolean;
}

/** The name of the root type is not saved: it can say something about the user's data. */
export const settingsStore = createToolSettings<Settings>(
  "json-to-types",
  { target: "typescript", declaration: "interface", exported: true, nullAsMissing: false },
  {
    target: (value) => TARGETS.some((target) => target === value),
    declaration: (value) => DECLARATIONS.some((declaration) => declaration === value),
    exported: (value) => typeof value === "boolean",
    nullAsMissing: (value) => typeof value === "boolean",
  },
);
