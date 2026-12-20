import { defineConfig } from "eslint/config";

import base, { complexityBaseline } from "@devkit/config-eslint/base";

export default defineConfig([
  ...base,
  complexityBaseline([
    "src/curl/generate/fetch.ts",
    "src/curl/generate/go.ts",
    "src/curl/generate/java.ts",
    "src/curl/generate/python.ts",
    "src/curl/parse.ts",
    "src/curl/tokenize.ts",
    "src/headers/analyze/caching.ts",
    "src/headers/analyze/cors.ts",
    "src/headers/analyze/csp.ts",
    "src/headers/parse.ts",
  ]),
]);
