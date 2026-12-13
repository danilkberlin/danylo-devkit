"use client";

import { useRouter } from "next/navigation";
import { useMessages, useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { NoToolsFound } from "@/components/catalog/no-tools-found";
import { SearchField } from "@/components/catalog/search-field";
import { ToolGrid } from "@/components/catalog/tool-card";
import { useToolSearch } from "@/hooks/use-tool-search";
import { manifestText } from "@/i18n/manifest-text";
import type { ToolManifest } from "@/registry/manifest";

interface HomeSearchProps {
  tools: readonly ToolManifest[];
  /** Above the search box. */
  intro: ReactNode;
  /** Below the search box. */
  shortcuts: ReactNode;
  /** The rest of the page. Search results take its place. */
  children: ReactNode;
}

/** Hero with the tool search, and the page below it. */
export function HomeSearch({ tools, intro, shortcuts, children }: HomeSearchProps) {
  const t = useTranslations();
  const messages = useMessages();
  const router = useRouter();
  const search = useToolSearch(tools);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  // Picks up what was typed before the page became interactive.
  useEffect(() => {
    if (input.current?.value) setQuery(input.current.value);
  }, []);

  const searching = query.trim() !== "";
  const found = searching ? search(query) : [];
  const first = found[0];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-12 px-4 py-12 md:py-16">
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 text-center">
        {intro}
        <form
          role="search"
          className="w-full"
          onSubmit={(event) => {
            event.preventDefault();
            if (first) router.push(`/tools/${first.slug}`);
          }}
        >
          <SearchField
            ref={input}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            className="h-11"
          />
        </form>
        {shortcuts}
      </div>
      {/* Always mounted, so that screen readers announce changes. */}
      <p role="status" className="text-center text-sm text-muted-foreground empty:hidden">
        {searching && t("catalog.count", { count: found.length })}
        {first && (
          <>
            {". "}
            {t("home.enterOpens", {
              name: manifestText(messages, "tools", first.id, first).name,
            })}
          </>
        )}
      </p>
      {searching ? (
        <section aria-label={t("home.results")}>
          {first ? <ToolGrid tools={found} /> : <NoToolsFound />}
        </section>
      ) : (
        children
      )}
    </div>
  );
}
