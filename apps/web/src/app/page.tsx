import { ArrowRightIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ToolGrid } from "@/components/catalog/tool-card";
import { CategoryLinks } from "@/components/home/category-links";
import { HomeSearch } from "@/components/home/home-search";
import { HomeSection } from "@/components/home/home-section";
import { SavedTools } from "@/components/home/saved-tools";
import { WhyDevKit } from "@/components/home/why-devkit";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/page-metadata";
import { getFeatured, getTools } from "@/registry";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("site");
  return pageMetadata({ description: t("description"), path: "/" });
}

export default function HomePage() {
  const t = useTranslations("home");
  const tools = getTools();

  return (
    <HomeSearch
      tools={tools}
      intro={
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-5xl">
            {t("title")}
          </h1>
          <p className="text-lg text-balance text-muted-foreground">{t("subtitle")}</p>
        </div>
      }
      shortcuts={<CategoryLinks tools={tools} className="justify-center" />}
    >
      <SavedTools tools={tools} />
      <HomeSection id="featured" title={t("featured")}>
        <ToolGrid tools={getFeatured()} />
      </HomeSection>
      <HomeSection
        id="all-tools"
        title={t("all")}
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/tools" prefetch={false}>
              {t("browse")}
              <ArrowRightIcon aria-hidden="true" />
            </Link>
          </Button>
        }
      >
        <ToolGrid tools={tools} />
      </HomeSection>
      <WhyDevKit />
    </HomeSearch>
  );
}
