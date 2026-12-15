"use client";

import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { useDocsSearch } from "@/hooks/use-docs-search";
import type { DocResult } from "@/lib/docs/search";

interface DocsSearchProps {
  /** The page. Search results take its place. */
  children: ReactNode;
  /** Next to the page, hidden together with it. */
  aside?: ReactNode;
}

/** Search box above a docs page. Two columns of the grid in `app/docs`. */
export function DocsSearch({ children, aside }: DocsSearchProps) {
  const t = useTranslations("docs");
  const router = useRouter();
  const search = useDocsSearch();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  // Picks up what was typed before the page became interactive.
  useEffect(() => {
    if (input.current?.value) setQuery(input.current.value);
  }, []);

  const searching = query.trim() !== "";
  const results = searching && typeof search === "function" ? search(query) : [];
  const first = results[0];
  const status = () => {
    if (search === "loading") return t("searchLoading");
    if (search === "failed") return t("searchFailed");
    return t("searchCount", { count: results.length });
  };
  // A result can be on this page, which then has to be visible again.
  const close = () => {
    setQuery("");
  };

  return (
    <>
      <div className="flex min-w-0 flex-col gap-8">
        <form
          role="search"
          className="relative"
          onSubmit={(event) => {
            event.preventDefault();
            if (!first) return;
            close();
            router.push(first.href);
          }}
        >
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            ref={input}
            type="search"
            aria-label={t("search")}
            placeholder={t("searchPlaceholder")}
            autoComplete="off"
            spellCheck={false}
            className="pl-8"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </form>
        {/* Always mounted, so that screen readers announce changes. */}
        <p role="status" className="text-sm text-muted-foreground empty:hidden">
          {searching && status()}
        </p>
        {searching ? (
          first && <Results results={results} onOpen={close} />
        ) : (
          <div className="flex min-w-0 flex-col gap-10">{children}</div>
        )}
      </div>
      {!searching && aside}
    </>
  );
}

function Results({ results, onOpen }: { results: readonly DocResult[]; onOpen: () => void }) {
  const t = useTranslations("docs");

  return (
    <section aria-label={t("searchResults")}>
      {/* The docs are written in English only. */}
      <ul lang="en" className="flex flex-col gap-2">
        {results.map(({ href, page, heading, excerpt }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              onClick={onOpen}
              className="flex flex-col gap-1 rounded-lg border p-4 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {heading && <span className="text-sm text-muted-foreground">{page}</span>}
              <span className="font-medium">{heading ?? page}</span>
              <span className="text-sm wrap-anywhere text-muted-foreground">
                {excerpt.map(({ text, match }, index) =>
                  match ? (
                    <mark key={index} className="bg-transparent font-semibold text-foreground">
                      {text}
                    </mark>
                  ) : (
                    text
                  ),
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
