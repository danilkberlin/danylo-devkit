import type { ReactNode } from "react";

import { SplitPane } from "@/components/workspace/split-pane";

interface ToolLayoutProps {
  /** Tool id; the split position is saved per tool. */
  id: string;
  /** Options and actions above the workspace. */
  toolbar?: ReactNode;
  input: { label: string; content: ReactNode };
  result: { label: string; content: ReactNode };
  /** Errors, warnings or facts about the result, announced to screen readers. */
  status?: ReactNode;
}

/** The interactive part of every tool: toolbar, input and result panes, status line. */
export function ToolLayout({ id, toolbar, input, result, status }: ToolLayoutProps) {
  return (
    <div className="flex flex-col gap-3">
      {toolbar && (
        <div role="group" aria-label="Toolbar" className="flex flex-wrap items-center gap-2">
          {toolbar}
        </div>
      )}
      <SplitPane id={id} first={input} second={result} className="min-h-80 md:h-[32rem]" />
      <div role="status" className="min-h-5 text-sm text-muted-foreground">
        {status}
      </div>
    </div>
  );
}
