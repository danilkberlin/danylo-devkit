import { createToolSettings } from "@/lib/tool-settings";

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
