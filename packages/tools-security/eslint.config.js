import { defineConfig } from "eslint/config";

import base, { complexityBaseline } from "@devkit/config-eslint/base";

export default defineConfig([
  ...base,
  complexityBaseline(["src/jwt/keys.ts", "src/jwt/verify.ts"]),
]);
