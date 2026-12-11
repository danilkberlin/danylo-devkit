import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { siteConfig } from "@/site.config";

export default function HomePage() {
  const t = useTranslations("site");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-4 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{siteConfig.name}</h1>
        <p className="text-lg text-muted-foreground">{t("description")}</p>
      </div>
      <div>
        <Button asChild>
          <a href={siteConfig.repositoryUrl}>{t("viewOnGitHub")}</a>
        </Button>
      </div>
    </main>
  );
}
