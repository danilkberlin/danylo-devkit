"use client";

import { useMessages } from "next-intl";
import { useMemo } from "react";

import { manifestText } from "@/i18n/manifest-text";
import type { ToolManifest } from "@/registry/manifest";
import { createToolSearch } from "@/registry/search";

/** Search over `tools` in the current language, see `createToolSearch`. */
export function useToolSearch(
  tools: readonly ToolManifest[],
): (query: string) => readonly ToolManifest[] {
  const messages = useMessages();
  return useMemo(
    () => createToolSearch(tools, (tool) => manifestText(messages, "tools", tool.id, tool)),
    [tools, messages],
  );
}
