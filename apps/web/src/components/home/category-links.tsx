import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { useManifestText } from "@/i18n/manifest-text";
import { DEFAULT_FILTERS, serializeFilters } from "@/lib/catalog";
import { categories, type Category } from "@/registry/categories";
import { icons } from "@/registry/icons";
import type { ToolManifest } from "@/registry/manifest";

/** Links to the catalog, one for each category that has tools. */
export function CategoryLinks({ tools }: { tools: readonly ToolManifest[] }) {
  const t = useTranslations("nav");
  const used = categories.filter(({ slug }) => tools.some((tool) => tool.category === slug));

  return (
    <nav aria-label={t("categories")}>
      <ul className="flex flex-wrap justify-center gap-2">
        {used.map((category) => (
          <li key={category.slug}>
            <CategoryLink category={category} />
          </li>
        ))}
      </ul>
    </nav>
  );
}

function CategoryLink({ category }: { category: Category }) {
  const Icon = icons[category.icon];
  const { name } = useManifestText("categories", category.slug, category);
  const query = serializeFilters({ ...DEFAULT_FILTERS, category: category.slug });

  return (
    <Button asChild variant="outline" size="sm" className="rounded-full">
      <Link href={`/tools?${query}`} prefetch={false}>
        <Icon aria-hidden="true" />
        {name}
      </Link>
    </Button>
  );
}
