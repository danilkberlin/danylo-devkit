import type { MetadataRoute } from "next";

import { getDocPages } from "@/lib/docs";
import { absoluteUrl } from "@/lib/site-url";
import { getByCategory, getTools } from "@/registry";
import { CATEGORY_SLUGS } from "@/registry/categories";

export const dynamic = "force-static";

/** Every page that search engines should find. Internal pages under `/dev` are left out. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/tools",
    "/categories",
    "/about",
    // Categories without tools ask not to be indexed.
    ...CATEGORY_SLUGS.filter((slug) => getByCategory(slug).length > 0).map(
      (slug) => `/categories/${slug}`,
    ),
    ...getTools().map(({ slug }) => `/tools/${slug}`),
    ...getDocPages().map(({ href }) => href),
  ];
  return paths.map((path) => ({ url: absoluteUrl(path) }));
}
