import type { Metadata } from "next";

import { currentLocale } from "@/i18n/config";
import { OG_SIZE } from "@/lib/og-size";
import { absoluteUrl } from "@/lib/site-url";
import { siteConfig } from "@/site.config";

interface PageInfo {
  /** Without the name of the site, which is added. The home page has none. */
  title?: string;
  description: string;
  /** Path of the page, e.g. `/tools`. */
  path: string;
  /** Path of the preview image. */
  image?: string;
}

/** Title, description, canonical URL and link preview of a page that can be indexed. */
export function pageMetadata({
  title,
  description,
  path,
  image = "/og/default.png",
}: PageInfo): Metadata {
  const url = absoluteUrl(path);
  const heading = title ?? siteConfig.name;

  return {
    title: title ? `${title} · ${siteConfig.name}` : siteConfig.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      locale: currentLocale,
      url,
      title: heading,
      description,
      images: [{ url: absoluteUrl(image), ...OG_SIZE, alt: heading }],
    },
    // The title, description and image come from Open Graph.
    twitter: { card: "summary_large_image" },
  };
}
