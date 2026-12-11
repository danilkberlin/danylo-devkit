import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { siteConfig } from "@/site.config";

/** Issue form link with the tool's name in the title. Never add user input here. */
function issueUrl(base: string, toolName: string): string {
  const url = new URL(base);
  url.searchParams.set("title", `${toolName}: `);
  return url.href;
}

export function ToolFeedback({ toolName }: { toolName: string }) {
  const t = useTranslations("toolPage");

  return (
    <section aria-labelledby="feedback" className="flex flex-col gap-3 border-t pt-6">
      <h2 id="feedback" className="text-lg font-semibold">
        {t("feedback")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("feedbackText")}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" asChild>
          <a href={issueUrl(siteConfig.reportBugUrl, toolName)}>{t("reportBug")}</a>
        </Button>
        <Button variant="outline" asChild>
          <a href={issueUrl(siteConfig.requestFeatureUrl, toolName)}>{t("requestFeature")}</a>
        </Button>
      </div>
    </section>
  );
}
