import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { useManifestText } from "@/i18n/manifest-text";
import { cn } from "@/lib/utils";
import { categories, type Category } from "@/registry/categories";
import { icons } from "@/registry/icons";
import type { ToolManifest } from "@/registry/manifest";

interface CategoryLinksProps {
  tools: readonly ToolManifest[];
  className?: string;
}

/** Links to the pages of the categories that have tools. */
export function CategoryLinks({ tools, className }: CategoryLinksProps) {
  const t = useTranslations("nav");
  const used = categories.filter(({ slug }) => tools.some((tool) => tool.category === slug));

  return (
    <nav aria-label={t("categories")}>
      <ul className={cn("flex flex-wrap gap-2", className)}>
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

  return (
    <Button asChild variant="outline" size="sm" className="rounded-full">
      <Link href={`/categories/${category.slug}`} prefetch={false}>
        <Icon aria-hidden="true" />
        {name}
      </Link>
    </Button>
  );
}
