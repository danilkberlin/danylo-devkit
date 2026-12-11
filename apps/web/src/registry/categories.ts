import type { IconName } from "./icons";

export const CATEGORY_SLUGS = [
  "json",
  "security",
  "http",
  "database",
  "devops",
  "webhooks",
  "utilities",
] as const;

export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export interface Category {
  slug: CategorySlug;
  name: string;
  description: string;
  icon: IconName;
}

const CATEGORIES: Record<CategorySlug, Omit<Category, "slug">> = {
  json: {
    name: "JSON",
    description: "Format, compare, validate and convert JSON.",
    icon: "braces",
  },
  security: {
    name: "Security",
    description: "Inspect tokens, generate identifiers and hashes.",
    icon: "shield",
  },
  http: {
    name: "HTTP",
    description: "Build requests and understand headers.",
    icon: "globe",
  },
  database: {
    name: "Database",
    description: "Format SQL, read query plans and explore schemas.",
    icon: "database",
  },
  devops: {
    name: "DevOps",
    description: "Work with cron, environment files and Dockerfiles.",
    icon: "server",
  },
  webhooks: {
    name: "Webhooks",
    description: "Receive, inspect and replay webhooks.",
    icon: "webhook",
  },
  utilities: {
    name: "Utilities",
    description: "Encode, decode and convert everyday values.",
    icon: "wrench",
  },
};

/** All categories, in display order. */
export const categories: readonly Category[] = CATEGORY_SLUGS.map((slug) => ({
  slug,
  ...CATEGORIES[slug],
}));

export function getCategory(slug: CategorySlug): Category {
  return { slug, ...CATEGORIES[slug] };
}
