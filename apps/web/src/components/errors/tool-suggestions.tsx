"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import { ToolGrid } from "@/components/catalog/tool-card";
import { HomeSection } from "@/components/home/home-section";
import { useToolSearch } from "@/hooks/use-tool-search";
import type { ToolManifest } from "@/registry/manifest";
import { suggestTools } from "@/registry/suggest";

const subscribe = () => () => undefined;

/** Tools that match words in the address of the missing page. */
export function ToolSuggestions({ tools }: { tools: readonly ToolManifest[] }) {
  const t = useTranslations("notFound");
  const search = useToolSearch(tools);
  // One static page answers for every address, so only the browser knows the address.
  const path = useSyncExternalStore(
    subscribe,
    () => window.location.pathname,
    () => "",
  );
  const suggestions = suggestTools(search, path);
  if (suggestions.length === 0) return null;

  return (
    <HomeSection id="suggestions" title={t("suggestions")}>
      <ToolGrid tools={suggestions} />
    </HomeSection>
  );
}
