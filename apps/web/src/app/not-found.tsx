import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ToolSuggestions } from "@/components/errors/tool-suggestions";
import { HomeSearch } from "@/components/home/home-search";
import { Button } from "@/components/ui/button";
import { getTools } from "@/registry";
import { siteConfig } from "@/site.config";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notFound");
  return { title: `${t("title")} · ${siteConfig.name}`, description: t("text") };
}

export default function NotFound() {
  const t = useTranslations("notFound");
  const tools = getTools();

  return (
    <HomeSearch
      tools={tools}
      intro={
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">{t("title")}</h1>
          <p className="text-lg text-balance text-muted-foreground">{t("text")}</p>
        </div>
      }
      shortcuts={
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline">
            <Link href="/tools">{t("allTools")}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">{t("home")}</Link>
          </Button>
        </div>
      }
    >
      <ToolSuggestions tools={tools} />
    </HomeSearch>
  );
}
