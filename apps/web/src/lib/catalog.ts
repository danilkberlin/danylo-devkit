import { CATEGORY_SLUGS, type CategorySlug } from "@/registry/categories";
import type { ToolManifest } from "@/registry/manifest";

/** Filters of the tools catalog and how they are written in the URL. */

export const SORTS = ["popular", "recent"] as const;
export type Sort = (typeof SORTS)[number];

export interface CatalogFilters {
  query: string;
  category: CategorySlug | null;
  sort: Sort;
}

export const DEFAULT_FILTERS: CatalogFilters = { query: "", category: null, sort: "popular" };

/** Reads filters from the URL query; unknown values count as not set. */
export function parseFilters(params: Pick<URLSearchParams, "get">): CatalogFilters {
  return {
    query: params.get("q") ?? DEFAULT_FILTERS.query,
    category: CATEGORY_SLUGS.find((slug) => slug === params.get("category")) ?? null,
    sort: SORTS.find((sort) => sort === params.get("sort")) ?? DEFAULT_FILTERS.sort,
  };
}

/** The URL query for the filters, without defaults: empty when nothing is filtered. */
export function serializeFilters({ query, category, sort }: CatalogFilters): string {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (category) params.set("category", category);
  if (sort !== DEFAULT_FILTERS.sort) params.set("sort", sort);
  return params.toString();
}

const byName = (a: ToolManifest, b: ToolManifest) => a.name.localeCompare(b.name, "en");

const COMPARE: Record<Sort, (a: ToolManifest, b: ToolManifest) => number> = {
  popular: (a, b) => b.popularity - a.popularity || byName(a, b),
  recent: (a, b) => b.addedAt.localeCompare(a.addedAt) || byName(a, b),
};

/** The tools to show. A search keeps its order, best match first, unless sorted by date. */
export function filterTools(
  search: (query: string) => readonly ToolManifest[],
  { query, category, sort }: CatalogFilters,
): ToolManifest[] {
  const found = search(query).filter((tool) => !category || tool.category === category);
  return query.trim() && sort === "popular" ? found : found.toSorted(COMPARE[sort]);
}
