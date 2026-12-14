import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { useManifestText } from "@/i18n/manifest-text";
import { pageMetadata } from "@/lib/page-metadata";
import { getByCategory } from "@/registry";
import { categories, type Category } from "@/registry/categories";
import { icons } from "@/registry/icons";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("categories");
  return pageMetadata({ title: t("title"), description: t("description"), path: "/categories" });
}

export default function CategoriesPage() {
  const t = useTranslations("categories");

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-lg text-muted-foreground">{t("description")}</p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <CategoryCard key={category.slug} category={category} />
        ))}
      </ul>
    </div>
  );
}

function CategoryCard({ category }: { category: Category }) {
  const t = useTranslations();
  const Icon = icons[category.icon];
  const { name, description } = useManifestText("categories", category.slug, category);
  const count = getByCategory(category.slug).length;

  return (
    <li className="relative flex flex-col gap-3 rounded-lg border bg-card p-4 transition-colors hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
      <div className="flex items-center gap-2">
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        {/* Covers the whole card. */}
        <Link
          href={`/categories/${category.slug}`}
          prefetch={false}
          className="font-medium outline-none after:absolute after:inset-0"
        >
          {name}
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">{description}</p>
      <p className="mt-auto text-sm font-medium">
        {count > 0 ? t("catalog.count", { count }) : t("categories.empty")}
      </p>
    </li>
  );
}
