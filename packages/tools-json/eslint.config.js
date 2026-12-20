import { defineConfig } from "eslint/config";

import base, { complexityBaseline } from "@devkit/config-eslint/base";

export default defineConfig([
  ...base,
  complexityBaseline([
    "src/diff/ignore.ts",
    "src/schema/generate.ts",
    "src/schema/violations.ts",
    "src/tree/tree.ts",
    "src/types/shape.ts",
  ]),
]);
