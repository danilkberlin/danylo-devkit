import { base64 } from "@/tools/base64/manifest";
import { cronParser } from "@/tools/cron-parser/manifest";
import { curlConverter } from "@/tools/curl-converter/manifest";
import { envDiff } from "@/tools/env-diff/manifest";
import { hashGenerator } from "@/tools/hash-generator/manifest";
import { headersAnalyzer } from "@/tools/headers-analyzer/manifest";
import { jsonDiff } from "@/tools/json-diff/manifest";
import { jsonFormatter } from "@/tools/json-formatter/manifest";
import { jsonSchema } from "@/tools/json-schema/manifest";
import { jsonToTypes } from "@/tools/json-to-types/manifest";
import { jwtDebugger } from "@/tools/jwt-debugger/manifest";
import { regexTester } from "@/tools/regex-tester/manifest";
import { sqlFormatter } from "@/tools/sql-formatter/manifest";
import { timestampConverter } from "@/tools/timestamp-converter/manifest";
import { urlEncoder } from "@/tools/url-encoder/manifest";
import { uuidGenerator } from "@/tools/uuid-generator/manifest";

import type { ToolManifest } from "./manifest";

/** Every tool on the site. Add a tool's manifest here to publish it. */
export const tools: readonly ToolManifest[] = [
  jsonFormatter,
  jsonDiff,
  jsonToTypes,
  sqlFormatter,
  jwtDebugger,
  uuidGenerator,
  hashGenerator,
  base64,
  urlEncoder,
  timestampConverter,
  cronParser,
  envDiff,
  jsonSchema,
  headersAnalyzer,
  curlConverter,
  regexTester,
];
