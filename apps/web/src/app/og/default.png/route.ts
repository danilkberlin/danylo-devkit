import { getTranslations } from "next-intl/server";

import { createOgImage } from "@/lib/og-image";
import { siteConfig } from "@/site.config";

export const dynamic = "force-static";

/** `/og/default.png`: the preview image of pages without their own. */
export async function GET() {
  const t = await getTranslations("site");
  return createOgImage({ title: siteConfig.name, description: t("description") });
}
