"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { ToolGrid } from "@/components/catalog/tool-card";
import { HomeSection } from "@/components/home/home-section";
import { Button } from "@/components/ui/button";
import { useToolList } from "@/hooks/use-tool-list";
import { useManifestText } from "@/i18n/manifest-text";
import { favorites, recent } from "@/lib/tool-lists";
import { icons } from "@/registry/icons";
import type { ToolManifest } from "@/registry/manifest";

/** Favorites and recently used tools; each section only when it has any. */
export function SavedTools({ tools }: { tools: readonly ToolManifest[] }) {
  const t = useTranslations("toolLists");
  // Ids of tools that no longer exist are skipped.
  const find = (ids: readonly string[]) =>
    ids.flatMap((id) => tools.find((tool) => tool.id === id) ?? []);
  const favoriteTools = find(useToolList(favorites));
  const recentTools = find(useToolList(recent));

  return (
    <>
      {recentTools.length > 0 && (
        <HomeSection id="recent" title={t("recent")}>
          <ul className="flex flex-wrap gap-2">
            {recentTools.map((tool) => (
              <li key={tool.id}>
                <ToolLink tool={tool} />
              </li>
            ))}
          </ul>
        </HomeSection>
      )}
      {favoriteTools.length > 0 && (
        <HomeSection id="favorites" title={t("favorites")}>
          <ToolGrid tools={favoriteTools} />
        </HomeSection>
      )}
    </>
  );
}

function ToolLink({ tool }: { tool: ToolManifest }) {
  const Icon = icons[tool.icon];
  const { name } = useManifestText("tools", tool.id, tool);

  return (
    <Button asChild variant="outline" size="lg">
      <Link href={`/tools/${tool.slug}`} prefetch={false}>
        <Icon aria-hidden="true" />
        {name}
      </Link>
    </Button>
  );
}
