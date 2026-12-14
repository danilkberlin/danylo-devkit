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
  /** Title of the category's page. */
  title: string;
  /** One sentence, at most 160 characters. */
  description: string;
  /** Opens the category's page: what the tools are for. */
  intro: string;
  icon: IconName;
}

const CATEGORIES: Record<CategorySlug, Omit<Category, "slug">> = {
  json: {
    name: "JSON",
    title: "JSON tools",
    description: "Format, compare, validate and convert JSON.",
    intro:
      "APIs, logs and configuration files are full of JSON, and it is rarely easy to read. These tools make it readable, find the mistake that breaks it and show what changed between two versions.",
    icon: "braces",
  },
  security: {
    name: "Security",
    title: "Security tools",
    description: "Inspect tokens, generate identifiers and hashes.",
    intro:
      "Tokens, hashes and identifiers are part of every login and every API. These tools show what is inside a token and create the values you need, without sending your secrets to a server.",
    icon: "shield",
  },
  http: {
    name: "HTTP",
    title: "HTTP tools",
    description: "Build requests and understand headers.",
    intro:
      "Every API call is a request with a method, headers and a body, and small details decide whether it works. This category is about writing requests and understanding what comes back.",
    icon: "globe",
  },
  database: {
    name: "Database",
    title: "Database tools",
    description: "Format SQL, read query plans and explore schemas.",
    intro:
      "Queries from logs and ORMs often arrive as one long line. The tools in this category help you read, clean up and understand what your application asks the database.",
    icon: "database",
  },
  devops: {
    name: "DevOps",
    title: "DevOps tools",
    description: "Work with cron, environment files and Dockerfiles.",
    intro:
      "A wrong cron expression or a missing variable often shows up only after a deployment. This category is about checking schedules and configuration files before they reach a server.",
    icon: "server",
  },
  webhooks: {
    name: "Webhooks",
    title: "Webhook tools",
    description: "Receive, inspect and replay webhooks.",
    intro:
      "Webhooks are hard to debug, because another system decides when to send them and what is inside. This category is about seeing what really arrives and trying it again.",
    icon: "webhook",
  },
  utilities: {
    name: "Utilities",
    title: "Developer utilities",
    description: "Encode, decode and convert everyday values.",
    intro:
      "Some tasks come up every day: decode a Base64 string, read an encoded URL, turn a timestamp into a date. These tools do one such job each, right in the browser.",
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
