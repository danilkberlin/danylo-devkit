import Fuse, { type Expression } from "fuse.js";

import type { ToolManifest } from "./manifest";

export interface SearchEntry<T> {
  item: T;
  name: string;
  /** Further words people may search for. */
  terms?: readonly string[];
  description?: string;
}

const KEYS = [
  { name: "name", weight: 4 },
  { name: "terms", weight: 2 },
  { name: "description", weight: 1 },
];

/** 0 when the name starts with the query, 1 when it contains every word, otherwise 2. */
function nameRank(name: string, words: readonly string[]): number {
  const text = name.toLowerCase();
  if (text.startsWith(words.join(" "))) return 0;
  return words.every((word) => text.includes(word)) ? 1 : 2;
}

/**
 * Typo-tolerant search. Every word of the query has to match somewhere in an entry.
 * Matches in the name come first, then the best others. An empty query returns
 * everything, in the original order.
 */
export function createSearch<T>(entries: readonly SearchEntry<T>[]): (query: string) => T[] {
  const fuse = new Fuse(entries, { keys: KEYS, threshold: 0.3, ignoreLocation: true });

  return (query) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return entries.map(({ item }) => item);
    const everyWord: Expression = {
      $and: words.map((word) => ({ $or: KEYS.map(({ name }) => ({ [name]: word })) })),
    };
    // Fuse alone prefers entries that match in many fields to those with the exact name.
    return fuse
      .search(everyWord)
      .map(({ item: entry }) => ({ item: entry.item, rank: nameRank(entry.name, words) }))
      .toSorted((a, b) => a.rank - b.rank)
      .map(({ item }) => item);
  };
}

/**
 * Search over names, tags, keywords and descriptions of tools.
 *
 * @param getText Name and description in the current language. English names are found too.
 */
export function createToolSearch(
  tools: readonly ToolManifest[],
  getText: (tool: ToolManifest) => Pick<ToolManifest, "name" | "description"> = (tool) => tool,
): (query: string) => ToolManifest[] {
  return createSearch(
    tools.map((tool) => {
      const { name, description } = getText(tool);
      const terms = [...tool.tags, ...tool.keywords];
      if (name !== tool.name) terms.push(tool.name);
      return { item: tool, name, terms, description };
    }),
  );
}
