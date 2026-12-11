import type { CategorySlug } from "./categories";
import type { IconName } from "./icons";

/**
 * Everything the site knows about a tool. Rules are checked in `validate.ts`.
 *
 * Manifests are plain data and never import the tool's UI, not even with `import()`:
 * server components on every page read them, and Next.js would then ship the UI of
 * all tools to all pages.
 */
export interface ToolManifest {
  /** Stable kebab-case id, used for storage keys and feedback. Never change it. */
  id: string;
  /** Kebab-case URL segment: `/tools/<slug>`. */
  slug: string;
  name: string;
  /** One sentence, at most 160 characters. */
  description: string;
  category: CategorySlug;
  /** Shown on the tool card. */
  tags: readonly string[];
  /** Extra search terms that are not shown. */
  keywords: readonly string[];
  icon: IconName;
  status: "beta" | "stable";
  /** Where user input is processed. `client` tools never send it anywhere. */
  runsOn: "client" | "server" | "hybrid";
  /** ISO date, e.g. `2026-12-11`. */
  addedAt: string;
  featured: boolean;
  /** Higher sorts first. */
  popularity: number;
  /** Ids of related tools. */
  related: readonly string[];
}

type OptionalField = "keywords" | "featured" | "popularity" | "related";

/** Fills in the defaults of optional manifest fields. */
export function defineTool(
  manifest: Omit<ToolManifest, OptionalField> & Partial<Pick<ToolManifest, OptionalField>>,
): ToolManifest {
  return { keywords: [], featured: false, popularity: 0, related: [], ...manifest };
}
