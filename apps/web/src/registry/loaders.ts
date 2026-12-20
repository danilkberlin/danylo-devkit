import type { ComponentType } from "react";

/**
 * Imports each tool's UI, by tool id. Import this only from client components (see
 * `components/tool/tool-loader.tsx`): that makes each tool a separate chunk, loaded
 * only on its own page.
 */
export const loaders: Readonly<Record<string, () => Promise<{ default: ComponentType }>>> = {
  base64: () => import("@/tools/base64/base64"),
  "cron-parser": () => import("@/tools/cron-parser/cron-parser"),
  "curl-converter": () => import("@/tools/curl-converter/curl-converter"),
  "env-diff": () => import("@/tools/env-diff/env-diff"),
  "hash-generator": () => import("@/tools/hash-generator/hash-generator"),
  "headers-analyzer": () => import("@/tools/headers-analyzer/headers-analyzer"),
  "json-diff": () => import("@/tools/json-diff/json-diff"),
  "json-formatter": () => import("@/tools/json-formatter/json-formatter"),
  "json-schema": () => import("@/tools/json-schema/json-schema"),
  "json-to-types": () => import("@/tools/json-to-types/json-to-types"),
  "jwt-debugger": () => import("@/tools/jwt-debugger/jwt-debugger"),
  "regex-tester": () => import("@/tools/regex-tester/regex-tester"),
  "sql-formatter": () => import("@/tools/sql-formatter/sql-formatter"),
  "timestamp-converter": () => import("@/tools/timestamp-converter/timestamp-converter"),
  "url-encoder": () => import("@/tools/url-encoder/url-encoder"),
  "uuid-generator": () => import("@/tools/uuid-generator/uuid-generator"),
};
