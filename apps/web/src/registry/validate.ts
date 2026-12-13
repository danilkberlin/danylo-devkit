import { z } from "zod";

import { CATEGORY_SLUGS } from "./categories";
import { type IconName, icons } from "./icons";
import type { ToolManifest } from "./manifest";

const kebabCase = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be kebab-case, e.g. json-formatter");
const text = z.string().trim().min(1, "must not be empty");

const manifestSchema: z.ZodType<ToolManifest> = z.strictObject({
  id: kebabCase,
  slug: kebabCase,
  name: text,
  description: text.max(160),
  category: z.enum(CATEGORY_SLUGS),
  tags: z.array(text).min(1),
  keywords: z.array(text),
  icon: z.enum(Object.keys(icons) as [IconName, ...IconName[]]),
  status: z.enum(["beta", "stable"]),
  runsOn: z.enum(["client", "server", "hybrid"]),
  addedAt: z.iso.date(),
  featured: z.boolean(),
  popularity: z.number().nonnegative(),
  related: z.array(kebabCase),
});

/**
 * Checks all manifests and throws one error that lists every problem. The root layout
 * calls this, so a bad manifest fails `next build`. Server only: keeps Zod out of the
 * browser bundle.
 */
export function validateTools(tools: readonly ToolManifest[]): void {
  const problems: string[] = [];
  const ids = new Set<string>();
  const slugs = new Set<string>();
  // They are the title and description of the page, which search engines want to be unique.
  const names = new Set<string>();
  const descriptions = new Set<string>();

  for (const [index, tool] of tools.entries()) {
    const name = tool.id || `#${index}`;
    const result = manifestSchema.safeParse(tool);
    for (const issue of result.error?.issues ?? []) {
      problems.push(`${name}: ${issue.path.join(".") || "manifest"}: ${issue.message}`);
    }
    if (ids.has(tool.id)) problems.push(`${name}: duplicate id`);
    if (slugs.has(tool.slug)) problems.push(`${name}: duplicate slug "${tool.slug}"`);
    if (names.has(tool.name)) problems.push(`${name}: duplicate name "${tool.name}"`);
    if (descriptions.has(tool.description)) problems.push(`${name}: duplicate description`);
    ids.add(tool.id);
    slugs.add(tool.slug);
    names.add(tool.name);
    descriptions.add(tool.description);
  }

  for (const tool of tools) {
    // A missing list was already reported by the schema.
    for (const id of (tool.related as readonly string[] | undefined) ?? []) {
      if (id === tool.id) problems.push(`${tool.id}: related: lists itself`);
      else if (!ids.has(id)) problems.push(`${tool.id}: related: unknown tool "${id}"`);
    }
  }

  if (problems.length > 0) {
    throw new Error(`Invalid tool manifests:\n${problems.map((p) => `- ${p}`).join("\n")}`);
  }
}
