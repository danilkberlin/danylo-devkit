import type MiniSearch from "minisearch";

import { currentLocale, localePath } from "@/i18n/config";

/** A part of the docs that can be found. */
export interface DocEntry {
  /** Page and anchor, without the locale. */
  href: string;
  /** Title of the page. */
  page: string;
  /** Missing for the page itself. */
  heading?: string;
  text: string;
}

export interface ExcerptPart {
  text: string;
  /** Matches the query. */
  match: boolean;
}

export interface DocResult extends DocEntry {
  excerpt: ExcerptPart[];
}

export type DocsSearch = (query: string) => DocResult[];

const INDEX_URL = `${localePath(currentLocale)}/docs/search-index.json`;
const MAX_RESULTS = 20;
/** Length of an excerpt, in words. */
const EXCERPT_WORDS = 24;
/** Words before the first match in an excerpt. */
const WORDS_BEFORE = 6;

/** Splits like MiniSearch does, but keeps the separators (at odd positions). */
const SEPARATOR = /([\n\r\p{Z}\p{P}]+)/u;

let loading: Promise<DocsSearch> | undefined;

/**
 * Loads the index once per visit. It is one file with the whole text, so afterwards the
 * search needs no network, and no request ever contains the query.
 */
export function loadDocsSearch(): Promise<DocsSearch> {
  loading ??= load().catch((error: unknown) => {
    // Lets the next call try again.
    loading = undefined;
    throw error;
  });
  return loading;
}

async function load(): Promise<DocsSearch> {
  const [{ default: Search }, response] = await Promise.all([
    import("minisearch"),
    fetch(INDEX_URL),
  ]);
  if (!response.ok) throw new Error(`${INDEX_URL}: status ${response.status}`);
  return createDocsSearch(Search, (await response.json()) as DocEntry[]);
}

/** Every word of the query has to match: its beginning, or with a small typo. */
export function createDocsSearch(
  Search: typeof MiniSearch,
  entries: readonly DocEntry[],
): DocsSearch {
  const index = new Search<DocEntry>({
    idField: "href",
    fields: ["page", "heading", "text"],
    searchOptions: {
      boost: { heading: 4, page: 2 },
      prefix: true,
      fuzzy: (term) => (term.length > 4 ? 0.2 : false),
      combineWith: "AND",
    },
  });
  index.addAll(entries);
  const byHref = new Map(entries.map((entry) => [entry.href, entry]));

  return (query) =>
    index
      .search(query)
      .slice(0, MAX_RESULTS)
      .flatMap(({ id, terms }) => {
        const entry = byHref.get(id as string);
        return entry ? [{ ...entry, excerpt: createExcerpt(entry.text, terms) }] : [];
      });
}

/** The text around the first match, or the beginning if only the heading matches. */
export function createExcerpt(text: string, terms: readonly string[]): ExcerptPart[] {
  const found = new Set(terms);
  // Words are at even positions, what is between them at odd ones.
  const pieces = text.split(SEPARATOR);
  const isMatch = (piece: string) => found.has(piece.toLowerCase());
  const first = Math.max(0, Math.floor(pieces.findIndex(isMatch) / 2));
  const start = first > WORDS_BEFORE ? (first - WORDS_BEFORE) * 2 : 0;
  const end = start + EXCERPT_WORDS * 2 - 1;

  const parts: ExcerptPart[] = [];
  const add = (piece: string, match: boolean) => {
    const last = parts.at(-1);
    if (last?.match === match) last.text += piece;
    else if (piece) parts.push({ text: piece, match });
  };
  if (start > 0) add("… ", false);
  for (const piece of pieces.slice(start, end)) add(piece, isMatch(piece));
  if (end < pieces.length) add(" …", false);
  return parts;
}
