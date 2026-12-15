import { createToolSettings } from "@/lib/tool-settings";

export interface Settings {
  /** Compares which variables are set, not their values. */
  namesOnly: boolean;
  onlyDifferences: boolean;
}

const isBoolean = (value: unknown) => typeof value === "boolean";

/** Only the two switches. The files themselves are never saved. */
export const settingsStore = createToolSettings<Settings>(
  "env-diff",
  { namesOnly: false, onlyDifferences: false },
  { namesOnly: isBoolean, onlyDifferences: isBoolean },
);
