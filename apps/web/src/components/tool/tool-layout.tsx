import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";

import { StatusPanel } from "@/components/tool/status-panel";
import { SplitPane } from "@/components/workspace/split-pane";

interface ToolLayoutProps {
  /** Tool id; the split position is saved per tool. */
  id: string;
  /** Options and actions above the workspace. */
  toolbar?: ReactNode;
  input: { label: string; content: ReactNode };
  result: { label: string; content: ReactNode };
  /** Outcome of the last run, announced to screen readers. */
  status: ComponentProps<typeof StatusPanel>;
}

/** The interactive part of every tool: toolbar, input and result panes, status line. */
export function ToolLayout({ id, toolbar, input, result, status }: ToolLayoutProps) {
  const t = useTranslations("toolPage");

  return (
    <div className="flex flex-col gap-3">
      {toolbar && (
        <div role="group" aria-label={t("toolbar")} className="flex flex-wrap items-center gap-2">
          {toolbar}
        </div>
      )}
      <SplitPane id={id} first={input} second={result} className="min-h-80 md:h-[32rem]" />
      <div role="status" className="min-h-5 text-sm">
        <StatusPanel {...status} />
      </div>
    </div>
  );
}
