// @ts-check
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

import { base } from "./base.js";

/** Config for the Next.js app: Next.js + React rules on top of `base`. */
export const next = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...base,
  globalIgnores(["next-env.d.ts"]),
]);

export default next;
