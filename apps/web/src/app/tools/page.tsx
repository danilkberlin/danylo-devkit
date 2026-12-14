import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Catalog, CatalogView } from "@/components/catalog/catalog";
import { CategoryLinks } from "@/components/home/category-links";
import { pageMetadata } from "@/lib/page-metadata";
import { getTools } from "@/registry";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalog");
  return pageMetadata({ title: t("title"), description: t("description"), path: "/tools" });
}

export default function ToolsPage() {
  const t = useTranslations("catalog");
  const tools = getTools();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-lg text-muted-foreground">{t("description")}</p>
      </header>
      <CategoryLinks tools={tools} />
      {/* The query is only known in the browser, so the static page lists all tools. */}
      <Suspense fallback={<CatalogView tools={tools} />}>
        <Catalog tools={tools} />
      </Suspense>
    </div>
  );
}
