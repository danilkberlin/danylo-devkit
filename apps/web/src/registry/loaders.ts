import type { ComponentType } from "react";

/**
 * Imports each tool's UI, by tool id. Import this only from client components (see
 * `components/tool/tool-loader.tsx`): that makes each tool a separate chunk, loaded
 * only on its own page.
 */
export const loaders: Readonly<Record<string, () => Promise<{ default: ComponentType }>>> = {
  example: () => import("@/tools/example/example-tool"),
  "json-formatter": () => import("@/tools/json-formatter/json-formatter"),
};
