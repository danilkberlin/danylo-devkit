import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { FavoriteButton } from "@/components/catalog/favorite-button";
import { ShortcutsDialog } from "@/components/tool/actions/shortcuts-dialog";
import { RecordVisit } from "@/components/tool/record-visit";
import { RelatedTools } from "@/components/tool/related-tools";
import { ToolFeedback } from "@/components/tool/tool-feedback";
import { Badge } from "@/components/ui/badge";
import { useManifestText } from "@/i18n/manifest-text";
import { getCategory } from "@/registry/categories";
import { icons } from "@/registry/icons";
import type { ToolManifest } from "@/registry/manifest";

interface ToolPageProps {
  tool: ToolManifest;
  related: readonly ToolManifest[];
  /** The interactive tool. */
  children: ReactNode;
  /** Usage docs, shown below the tool. */
  documentation?: ReactNode;
}

/** Page around every tool: header, the tool, documentation, related tools, feedback. */
export function ToolPage({ tool, related, children, documentation }: ToolPageProps) {
  const t = useTranslations("toolPage");
  const Icon = icons[tool.icon];
  const { name, description } = useManifestText("tools", tool.id, tool);
  const category = useManifestText("categories", tool.category, getCategory(tool.category));

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8">
      <RecordVisit toolId={tool.id} />
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Icon className="size-6" aria-hidden="true" />
          <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
          <Badge variant="secondary">{category.name}</Badge>
          {tool.status === "beta" && <Badge variant="warning">{t("beta")}</Badge>}
          {tool.runsOn === "client" && <Badge variant="success">{t("runsInBrowser")}</Badge>}
          <div className="ml-auto flex items-center gap-1">
            <FavoriteButton toolId={tool.id} toolName={name} />
            <ShortcutsDialog />
          </div>
        </div>
        <p className="text-muted-foreground">{description}</p>
      </header>
      <section aria-label={name}>{children}</section>
      {documentation && <section aria-label={t("documentation")}>{documentation}</section>}
      <RelatedTools tools={related} />
      <ToolFeedback toolName={tool.name} />
    </div>
  );
}
