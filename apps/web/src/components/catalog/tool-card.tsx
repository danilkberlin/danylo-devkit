import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { FavoriteButton } from "@/components/catalog/favorite-button";
import { Badge } from "@/components/ui/badge";
import { useManifestText } from "@/i18n/manifest-text";
import { getCategory } from "@/registry/categories";
import { icons } from "@/registry/icons";
import type { ToolManifest } from "@/registry/manifest";

/** Grid of tool cards. */
export function ToolGrid({ tools }: { tools: readonly ToolManifest[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool) => (
        <ToolCard key={tool.id} tool={tool} />
      ))}
    </ul>
  );
}

function ToolCard({ tool }: { tool: ToolManifest }) {
  const t = useTranslations();
  const Icon = icons[tool.icon];
  const { name, description } = useManifestText("tools", tool.id, tool);
  const category = useManifestText("categories", tool.category, getCategory(tool.category));

  return (
    <li className="group/card relative flex flex-col gap-3 rounded-lg border bg-card p-4 transition-colors hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
      <div className="flex items-center gap-2">
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        {/* Covers the whole card. */}
        <Link
          href={`/tools/${tool.slug}`}
          prefetch={false}
          className="font-medium outline-none after:absolute after:inset-0"
        >
          {name}
        </Link>
        {/* Above the link that covers the card. */}
        <FavoriteButton
          toolId={tool.id}
          toolName={name}
          className="relative z-10 -my-1 -mr-1 ml-auto"
        />
      </div>
      <p className="text-sm text-muted-foreground">{description}</p>
      <div className="flex flex-wrap gap-1.5">
        <Badge variant="secondary">{category.name}</Badge>
        {tool.status === "beta" && <Badge variant="warning">{t("toolPage.beta")}</Badge>}
        {tool.tags.map((tag) => (
          <Badge key={tag} variant="outline">
            {tag}
          </Badge>
        ))}
      </div>
      {/* The name is the link; this only shows that the card can be clicked. */}
      <span aria-hidden="true" className="mt-auto flex items-center gap-1 text-sm font-medium">
        {t("catalog.openTool")}
        <ArrowRightIcon className="size-4 transition-transform group-hover/card:translate-x-0.5" />
      </span>
    </li>
  );
}
