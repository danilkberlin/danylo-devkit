import {
  HASH_ALGORITHMS,
  HASH_FORMATS,
  type HashAlgorithm,
  type HashFormat,
} from "@devkit/tools-security";

import { createToolSettings } from "@/lib/tool-settings";

export interface Settings {
  algorithms: readonly HashAlgorithm[];
  format: HashFormat;
}

export const settingsStore = createToolSettings<Settings>(
  "hash-generator",
  { algorithms: ["MD5", "SHA-1", "SHA-256", "SHA-512"], format: "hex" },
  {
    algorithms: (value) =>
      Array.isArray(value) &&
      value.every((item) => HASH_ALGORITHMS.some((algorithm) => algorithm === item)),
    format: (value) => HASH_FORMATS.some((format) => format === value),
  },
);
