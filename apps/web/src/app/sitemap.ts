import type { MetadataRoute } from "next";

import { getDocPages } from "@/lib/docs";
import { absoluteUrl } from "@/lib/site-url";
import { getTools } from "@/registry";

export const dynamic = "force-static";

/** Every page that search engines should find. Internal pages under `/dev` are left out. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/tools",
    "/about",
    ...getTools().map(({ slug }) => `/tools/${slug}`),
    ...getDocPages().map(({ href }) => href),
  ];
  return paths.map((path) => ({ url: absoluteUrl(path) }));
}
