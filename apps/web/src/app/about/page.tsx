import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/site.config";

const SECTIONS = ["project", "privacy", "author", "contribute"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("about");
  return pageMetadata({ title: t("title"), description: t("description"), path: "/about" });
}

export default function AboutPage() {
  const t = useTranslations("about");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-4 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-lg text-muted-foreground">{t("description")}</p>
      </header>
      {SECTIONS.map((section) => (
        <section key={section} aria-labelledby={section} className="flex flex-col gap-3">
          <h2 id={section} className="text-xl font-semibold tracking-tight">
            {t(section)}
          </h2>
          <p className="leading-7">{t(`${section}Text`)}</p>
        </section>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/tools">{t("browse")}</Link>
        </Button>
        <Button asChild variant="outline">
          <a href={siteConfig.repositoryUrl}>{t("source")}</a>
        </Button>
        <Button asChild variant="outline">
          <a href={siteConfig.authorUrl}>{t("authorProfile")}</a>
        </Button>
      </div>
    </div>
  );
}
