"use client";

import { useTranslations } from "next-intl";

import type { Position, ToolError } from "@devkit/core";

import { Problem } from "@/components/tool/status-panel";

interface WarningListProps {
  warnings: readonly ToolError[];
  onSelectPosition: (position: Position) => void;
}

/** What the code leaves out or does differently, next to the code. */
export function WarningList({ warnings, onSelectPosition }: WarningListProps) {
  const t = useTranslations("curlConverter");
  if (warnings.length === 0) return null;

  return (
    <section
      aria-labelledby="curl-warnings"
      className="flex max-h-40 shrink-0 flex-col gap-2 overflow-y-auto rounded-lg border p-3 text-sm"
    >
      <h3 id="curl-warnings" className="font-medium">
        {t("warnings", { count: warnings.length })}
      </h3>
      {warnings.map((warning, index) => (
        <Problem
          key={index}
          problem={warning}
          onSelectPosition={(position) => {
            onSelectPosition(position);
          }}
        />
      ))}
    </section>
  );
}
