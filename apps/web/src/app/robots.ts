import type { MetadataRoute } from "next";

import { absoluteUrl, isPublicBuild } from "@/lib/site-url";

export const dynamic = "force-static";

/**
 * Previews and local builds must not be indexed. `/dev` is not listed for the public site:
 * crawlers have to open those pages to see that they are `noindex`.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isPublicBuild) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/" }, sitemap: absoluteUrl("/sitemap.xml") };
}
