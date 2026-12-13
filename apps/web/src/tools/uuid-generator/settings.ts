import {
  MAX_UUIDS,
  UUID_STYLES,
  UUID_VERSIONS,
  type UuidStyle,
  type UuidVersion,
} from "@devkit/tools-security";

import { createToolSettings } from "@/lib/tool-settings";

export interface Settings {
  version: UuidVersion;
  count: number;
  style: UuidStyle;
  uppercase: boolean;
}

export const settingsStore = createToolSettings<Settings>(
  "uuid-generator",
  { version: 4, count: 1, style: "standard", uppercase: false },
  {
    version: (value) => UUID_VERSIONS.some((version) => version === value),
    count: (value) => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= MAX_UUIDS,
    style: (value) => UUID_STYLES.some((style) => style === value),
    uppercase: (value) => typeof value === "boolean",
  },
);
