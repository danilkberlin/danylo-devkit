import { defineConfig } from "eslint/config";

import base, { complexityBaseline } from "@devkit/config-eslint/base";

export default defineConfig([
  ...base,
  complexityBaseline([
    "src/base64/base64.ts",
    "src/regex/explain.ts",
    "src/regex/scan.ts",
    "src/time/parse.ts",
  ]),
]);
