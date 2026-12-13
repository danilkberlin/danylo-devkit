import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";

import { currentLocale, localePath } from "@/i18n/config";
import { BRAND_COLORS } from "@/lib/brand";
import { siteConfig } from "@/site.config";

export const dynamic = "force-static";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations("site");
  // Next.js adds the base path to links, but not to what is inside the manifest.
  const base = localePath(currentLocale);

  return {
    name: siteConfig.name,
    short_name: "DevKit",
    description: t("description"),
    lang: currentLocale,
    id: `${base}/`,
    start_url: `${base}/`,
    display: "standalone",
    background_color: BRAND_COLORS.light,
    theme_color: BRAND_COLORS.light,
    icons: [
      { src: `${base}/icons/icon-192.png`, sizes: "192x192", type: "image/png" },
      { src: `${base}/icons/icon-512.png`, sizes: "512x512", type: "image/png" },
      {
        src: `${base}/icons/icon-maskable-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
