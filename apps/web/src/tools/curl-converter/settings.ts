import { CODE_TARGETS, type CodeTarget } from "@devkit/tools-http";

import { createToolSettings } from "@/lib/tool-settings";

export interface Settings {
  target: CodeTarget;
}

export const settingsStore = createToolSettings<Settings>(
  "curl-converter",
  { target: "fetch" },
  { target: (value) => CODE_TARGETS.some((target) => target === value) },
);
