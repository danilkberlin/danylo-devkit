import Fuse, { type Expression } from "fuse.js";

import type { ToolManifest } from "./manifest";

const KEYS = [
  { name: "name", weight: 4 },
  { name: "tags", weight: 2 },
  { name: "keywords", weight: 2 },
  { name: "description", weight: 1 },
];

interface Entry extends Pick<ToolManifest, "tags" | "keywords"> {
  tool: ToolManifest;
  name: string;
  description: string;
}

/**
 * Typo-tolerant search over names, tags, keywords and descriptions. Every word of the
 * query has to match somewhere; the best matches come first.
 *
 * @param getText Name and description in the current language. English names are found too.
 */
export function createToolSearch(
  tools: readonly ToolManifest[],
  getText: (tool: ToolManifest) => Pick<ToolManifest, "name" | "description"> = (tool) => tool,
): (query: string) => ToolManifest[] {
  const entries = tools.map((tool): Entry => {
    const { name, description } = getText(tool);
    const keywords = name === tool.name ? tool.keywords : [...tool.keywords, tool.name];
    return { tool, name, description, tags: tool.tags, keywords };
  });
  const fuse = new Fuse(entries, { keys: KEYS, threshold: 0.3, ignoreLocation: true });

  return (query) => {
    const words = query.split(/\s+/).filter(Boolean);
    if (words.length === 0) return [...tools];
    const everyWord: Expression = {
      $and: words.map((word) => ({ $or: KEYS.map(({ name }) => ({ [name]: word })) })),
    };
    return fuse.search(everyWord).map(({ item }) => item.tool);
  };
}
