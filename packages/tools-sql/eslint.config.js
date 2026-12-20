import { defineConfig } from "eslint/config";

import base, { complexityBaseline } from "@devkit/config-eslint/base";

export default defineConfig([
  ...base,
  complexityBaseline(["src/explain/analyze.ts", "src/explain/parse.ts"]),
]);
