import { Button } from "@/components/ui/button";
import { siteConfig } from "@/site.config";

/** Issue form link with the tool's name in the title. Never add user input here. */
function issueUrl(base: string, toolName: string): string {
  const url = new URL(base);
  url.searchParams.set("title", `${toolName}: `);
  return url.href;
}

export function ToolFeedback({ toolName }: { toolName: string }) {
  return (
    <section aria-labelledby="feedback" className="flex flex-col gap-3 border-t pt-6">
      <h2 id="feedback" className="text-lg font-semibold">
        Feedback
      </h2>
      <p className="text-sm text-muted-foreground">
        Something wrong or missing? Tell us on GitHub. Don’t include private data.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" asChild>
          <a href={issueUrl(siteConfig.reportBugUrl, toolName)}>Report bug</a>
        </Button>
        <Button variant="outline" asChild>
          <a href={issueUrl(siteConfig.requestFeatureUrl, toolName)}>Request feature</a>
        </Button>
      </div>
    </section>
  );
}
