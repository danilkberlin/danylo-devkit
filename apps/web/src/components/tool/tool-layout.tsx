import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";

import { RememberInput, type RememberInputProps } from "@/components/tool/remember-input";
import { StatusPanel } from "@/components/tool/status-panel";
import { type PaneName, SplitPane } from "@/components/workspace/split-pane";

interface ToolLayoutProps {
  /** Tool id; the split position is saved per tool. */
  id: string;
  /** Options and actions above the workspace. */
  toolbar?: ReactNode;
  input: { label: string; content: ReactNode };
  result: { label: string; content: ReactNode };
  /** The pane shown on small screens, where the other one is behind a tab. */
  activePane?: PaneName;
  onActivePaneChange?: (pane: PaneName) => void;
  /** Shows "Remember input". Get it from `useToolInput`. */
  rememberInput?: RememberInputProps;
  /** Outcome of the last run, announced to screen readers. */
  status: ComponentProps<typeof StatusPanel>;
}

/** The interactive part of every tool: toolbar, input and result panes, status line. */
export function ToolLayout({
  id,
  toolbar,
  input,
  result,
  activePane,
  onActivePaneChange,
  rememberInput,
  status,
}: ToolLayoutProps) {
  const t = useTranslations("toolPage");

  return (
    <div className="flex flex-col gap-3">
      {toolbar && (
        <div role="group" aria-label={t("toolbar")} className="flex flex-wrap items-center gap-2">
          {toolbar}
        </div>
      )}
      <SplitPane
        id={id}
        first={input}
        second={result}
        active={activePane}
        onActiveChange={onActivePaneChange}
        className="min-h-80 md:h-[32rem]"
      />
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div role="status" className="min-h-5 min-w-0 flex-1 basis-60 text-sm">
          <StatusPanel {...status} />
        </div>
        {rememberInput && (
          <RememberInput
            remembered={rememberInput.remembered}
            setRemembered={rememberInput.setRemembered}
          />
        )}
      </div>
    </div>
  );
}
