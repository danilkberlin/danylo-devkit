import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { siteConfig } from "@/site.config";

/** Shown instead of search results. Pass further actions as children. */
export function NoToolsFound({ children }: { children?: ReactNode }) {
  const t = useTranslations("catalog");

  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed px-4 py-12 text-center">
      <div className="flex flex-col gap-1">
        <p className="font-medium">{t("empty")}</p>
        <p className="text-sm text-muted-foreground">{t("emptyHint")}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {children}
        <Button asChild>
          <a href={siteConfig.requestToolUrl}>{t("requestTool")}</a>
        </Button>
      </div>
    </div>
  );
}
