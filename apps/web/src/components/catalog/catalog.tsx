"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useMessages, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { NoToolsFound } from "@/components/catalog/no-tools-found";
import { SearchField } from "@/components/catalog/search-field";
import { ToolGrid } from "@/components/catalog/tool-card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToolSearch } from "@/hooks/use-tool-search";
import { manifestText } from "@/i18n/manifest-text";
import {
  type CatalogFilters,
  DEFAULT_FILTERS,
  filterTools,
  parseFilters,
  serializeFilters,
  SORTS,
} from "@/lib/catalog";
import { categories } from "@/registry/categories";
import type { ToolManifest } from "@/registry/manifest";

/** Browsers limit how often a page may change its URL, so typing waits for a pause. */
const URL_DELAY_MS = 300;

const ALL = "all";

interface CatalogProps {
  tools: readonly ToolManifest[];
}

/** The tools catalog, with its filters in the URL. Needs a `Suspense` boundary. */
export function Catalog({ tools }: CatalogProps) {
  const params = useSearchParams().toString();
  const pathname = usePathname();
  const [filters, setFilters] = useState(() => parseFilters(new URLSearchParams(params)));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The URL follows the filters, except when a link or the back button changes the URL.
  const [lastParams, setLastParams] = useState(params);
  const [written, setWritten] = useState(params);
  if (params !== lastParams) {
    setLastParams(params);
    if (params !== written) {
      setWritten(params);
      setFilters(parseFilters(new URLSearchParams(params)));
    }
  }

  const writeUrl = (next: CatalogFilters) => {
    clearTimeout(timer.current);
    const query = serializeFilters(next);
    if (query === written) return;
    setWritten(query);
    window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
  };

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  return (
    <CatalogView
      tools={tools}
      filters={filters}
      onChange={(change) => {
        const next = { ...filters, ...change };
        setFilters(next);
        writeUrl(next);
      }}
      onType={(query) => {
        const next = { ...filters, query };
        setFilters(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          writeUrl(next);
        }, URL_DELAY_MS);
      }}
      onSearchBlur={() => {
        writeUrl(filters);
      }}
    />
  );
}

interface CatalogViewProps extends CatalogProps {
  filters?: CatalogFilters;
  onChange?: (change: Partial<CatalogFilters>) => void;
  onType?: (query: string) => void;
  onSearchBlur?: () => void;
}

/** The catalog without the URL: also the prerendered page, where the query is unknown. */
export function CatalogView({
  tools,
  filters = DEFAULT_FILTERS,
  onChange,
  onType,
  onSearchBlur,
}: CatalogViewProps) {
  const t = useTranslations("catalog");
  const messages = useMessages();
  const search = useToolSearch(tools);
  const found = filterTools(search, filters);
  const { query, category, sort } = filters;

  // Categories without tools are left out, unless a link selected one.
  const options = categories.filter(
    ({ slug }) => slug === category || tools.some((tool) => tool.category === slug),
  );

  return (
    <div className="flex flex-col gap-4">
      <search className="flex flex-col gap-2 sm:flex-row">
        <SearchField
          value={query}
          // Text typed into the prerendered page would be lost once the page is interactive.
          readOnly={!onType}
          onChange={(event) => onType?.(event.target.value)}
          onBlur={onSearchBlur}
        />
        <div className="flex gap-2">
          <Select
            value={category ?? ALL}
            onValueChange={(value) =>
              onChange?.({ category: options.find(({ slug }) => slug === value)?.slug ?? null })
            }
          >
            <SelectTrigger aria-label={t("category")} className="flex-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("allCategories")}</SelectItem>
              {options.map((option) => (
                <SelectItem key={option.slug} value={option.slug}>
                  {manifestText(messages, "categories", option.slug, option).name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={sort}
            onValueChange={(value) =>
              onChange?.({ sort: SORTS.find((option) => option === value) ?? sort })
            }
          >
            <SelectTrigger aria-label={t("sort")} className="flex-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </search>
      <p role="status" className="text-sm text-muted-foreground">
        {t("count", { count: found.length })}
      </p>
      {found.length > 0 ? (
        <ToolGrid tools={found} />
      ) : (
        <NoToolsFound>
          <Button
            variant="outline"
            onClick={() => onChange?.({ query: "", category: DEFAULT_FILTERS.category })}
          >
            {t("clearFilters")}
          </Button>
        </NoToolsFound>
      )}
    </div>
  );
}
