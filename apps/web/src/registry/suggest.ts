import type { ToolManifest } from "./manifest";

export const SUGGESTION_LIMIT = 3;

/** Parts of our own addresses that say nothing about what somebody is looking for. */
const IGNORED = new Set(["tools", "tool", "docs", "categories", "html", "www"]);

function words(path: string): string[] {
  let text = path;
  try {
    text = decodeURIComponent(path);
  } catch {
    // Malformed percent-encoding: take the path as it is.
  }
  const found = text.toLowerCase().split(/[^\p{L}\p{N}]+/u);
  // Shorter words match almost everything.
  return [...new Set(found)].filter((word) => word.length > 2 && !IGNORED.has(word));
}

/**
 * Tools that the path of a missing page could have meant, best first. Unlike in a search,
 * not every word has to match: `/json-formatter-online` still finds the JSON Formatter.
 */
export function suggestTools(
  search: (query: string) => readonly ToolManifest[],
  path: string,
  limit = SUGGESTION_LIMIT,
): ToolManifest[] {
  const scores = new Map<ToolManifest, number>();
  for (const word of words(path)) {
    for (const [index, tool] of search(word).entries()) {
      // A match counts 1, and a bit more the better it is.
      scores.set(tool, (scores.get(tool) ?? 0) + 1 + 1 / (index + 2));
    }
  }
  return [...scores]
    .toSorted(([, a], [, b]) => b - a)
    .slice(0, limit)
    .map(([tool]) => tool);
}
