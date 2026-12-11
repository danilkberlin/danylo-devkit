import { exampleTool } from "@/tools/example/manifest";
import { jsonFormatter } from "@/tools/json-formatter/manifest";

import type { ToolManifest } from "./manifest";

/** Every tool on the site. Add a tool's manifest here to publish it. */
export const tools: readonly ToolManifest[] = [exampleTool, jsonFormatter];
