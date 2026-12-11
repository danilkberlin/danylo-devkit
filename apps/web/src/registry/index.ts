import type { CategorySlug } from "./categories";
import type { ToolManifest } from "./manifest";
import { tools } from "./tools";

export const RELATED_LIMIT = 4;

/** Lookup helpers over a list of tools. The site uses the ones exported below. */
export function createRegistry(list: readonly ToolManifest[]) {
  const sorted = list.toSorted((a, b) => a.name.localeCompare(b.name, "en"));
  const bySlug = new Map(list.map((tool) => [tool.slug, tool]));
  const byId = new Map(list.map((tool) => [tool.id, tool]));

  /** All tools, by name. */
  const getTools = (): readonly ToolManifest[] => sorted;

  const getTool = (slug: string): ToolManifest | undefined => bySlug.get(slug);

  const getByCategory = (category: CategorySlug): ToolManifest[] =>
    sorted.filter((tool) => tool.category === category);

  /** Tools the manifest names, then others from the same category, up to `limit`. */
  const getRelated = (tool: ToolManifest, limit = RELATED_LIMIT): ToolManifest[] => {
    const named = tool.related.flatMap((id) => byId.get(id) ?? []);
    const related = new Set([...named, ...getByCategory(tool.category)]);
    related.delete(tool);
    return [...related].slice(0, limit);
  };

  return { getTools, getTool, getByCategory, getRelated };
}

export const { getTools, getTool, getByCategory, getRelated } = createRegistry(tools);
