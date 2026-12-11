import type { ReactNode } from "react";

import { ShortcutsDialog } from "@/components/tool/actions/shortcuts-dialog";
import { RelatedTools } from "@/components/tool/related-tools";
import { ToolFeedback } from "@/components/tool/tool-feedback";
import { Badge } from "@/components/ui/badge";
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
  const Icon = icons[tool.icon];

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Icon className="size-6" aria-hidden="true" />
          <h1 className="text-2xl font-semibold tracking-tight">{tool.name}</h1>
          <Badge variant="secondary">{getCategory(tool.category).name}</Badge>
          {tool.status === "beta" && <Badge variant="warning">Beta</Badge>}
          {tool.runsOn === "client" && <Badge variant="success">Runs in your browser</Badge>}
          <div className="ml-auto">
            <ShortcutsDialog />
          </div>
        </div>
        <p className="text-muted-foreground">{tool.description}</p>
      </header>
      <section aria-label={tool.name}>{children}</section>
      {documentation && <section aria-label="Documentation">{documentation}</section>}
      <RelatedTools tools={related} />
      <ToolFeedback toolName={tool.name} />
    </main>
  );
}
