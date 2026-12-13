import { useTranslations } from "next-intl";

import { ReportBugLink } from "@/components/report-bug-link";
import { Button } from "@/components/ui/button";
import { featureRequestUrl } from "@/lib/issue-url";
import type { ToolManifest } from "@/registry/manifest";

export function ToolFeedback({ tool }: { tool: ToolManifest }) {
  const t = useTranslations("toolPage");

  return (
    <section aria-labelledby="feedback" className="flex flex-col gap-3 border-t pt-6">
      <h2 id="feedback" className="text-lg font-semibold">
        {t("feedback")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("feedbackText")}</p>
      <div className="flex flex-wrap gap-2">
        {/* Only what the link needs: props of client components end up in the page. */}
        <ReportBugLink tool={{ id: tool.id, name: tool.name }}>{t("reportBug")}</ReportBugLink>
        <Button variant="outline" asChild>
          <a href={featureRequestUrl(tool)}>{t("requestFeature")}</a>
        </Button>
      </div>
    </section>
  );
}
