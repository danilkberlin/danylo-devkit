import { jsonFormatter } from "@/tools/json-formatter/manifest";
import { jwtDebugger } from "@/tools/jwt-debugger/manifest";

import type { ToolManifest } from "./manifest";

/** Every tool on the site. Add a tool's manifest here to publish it. */
export const tools: readonly ToolManifest[] = [jsonFormatter, jwtDebugger];
