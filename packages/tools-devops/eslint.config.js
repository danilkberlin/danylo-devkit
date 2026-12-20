import { defineConfig } from "eslint/config";

import base, { complexityBaseline } from "@devkit/config-eslint/base";

export default defineConfig([
  ...base,
  complexityBaseline([
    "src/cron/describe.ts",
    "src/cron/fields.ts",
    "src/cron/next-runs.ts",
    "src/cron/parse-field.ts",
    "src/cron/parse.ts",
  ]),
]);
