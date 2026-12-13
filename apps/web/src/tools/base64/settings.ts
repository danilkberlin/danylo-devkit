import { createToolSettings } from "@/lib/tool-settings";

/** Longer texts are shown without line wrapping, which is slow for very long lines. */
export const MAX_WRAPPED_LENGTH = 100_000;

export const STYLES = ["standard", "url", "dataUrl"] as const;
export type Style = (typeof STYLES)[number];

export interface Settings {
  style: Style;
}

export const settingsStore = createToolSettings<Settings>(
  "base64",
  { style: "standard" },
  { style: (value) => STYLES.some((style) => style === value) },
);
