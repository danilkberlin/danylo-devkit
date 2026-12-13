import { URL_MODES, type UrlMode } from "@devkit/tools-utils";

import { createToolSettings } from "@/lib/tool-settings";

export interface Settings {
  mode: UrlMode;
}

export const settingsStore = createToolSettings<Settings>(
  "url-encoder",
  { mode: "component" },
  { mode: (value) => URL_MODES.some((mode) => mode === value) },
);
