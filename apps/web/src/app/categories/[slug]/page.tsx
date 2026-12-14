import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMessages, getTranslations } from "next-intl/server";

import { NoToolsFound } from "@/components/catalog/no-tools-found";
import { ToolGrid } from "@/components/catalog/tool-card";
import { manifestText } from "@/i18n/manifest-text";
import { pageMetadata } from "@/lib/page-metadata";
import { getByCategory } from "@/registry";
import { categories } from "@/registry/categories";

interface Props {
  params: Promise<{ slug: string }>;
}

// Every category is prerendered; other slugs are 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return categories.map(({ slug }) => ({ slug }));
}

async function findCategory(params: Props["params"]) {
  const { slug } = await params;
  const category = categories.find((other) => other.slug === slug);
  return category && manifestText(await getMessages(), "categories", slug, category);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await findCategory(params);
  if (!category) return {};
  const { slug, title, description } = category;
  return {
    ...pageMetadata({ title, description, path: `/categories/${slug}` }),
    // Nothing to find there yet.
    ...(getByCategory(slug).length === 0 && { robots: { index: false } }),
  };
}

export default async function CategoryPage({ params }: Props) {
  const category = await findCategory(params);
  if (!category) notFound();
  const t = await getTranslations("categories");
  const tools = getByCategory(category.slug);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex max-w-3xl flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{category.title}</h1>
        <p className="text-lg text-muted-foreground">{category.intro}</p>
      </header>
      {tools.length > 0 ? (
        <ToolGrid tools={tools} />
      ) : (
        <NoToolsFound title={t("empty")} hint={t("emptyHint")} />
      )}
    </div>
  );
}
