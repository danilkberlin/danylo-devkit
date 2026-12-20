import { CircleCheckIcon, InfoIcon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { type Position, problemsOf, type Severity, type ToolError } from "@devkit/core";

import { Button } from "@/components/ui/button";
import type { Run } from "@/lib/timed";

const SEVERITIES: Record<Severity, { Icon: typeof InfoIcon; className: string }> = {
  error: { Icon: OctagonXIcon, className: "text-destructive" },
  warning: { Icon: TriangleAlertIcon, className: "text-warning" },
  info: { Icon: InfoIcon, className: "text-info" },
};

interface StatusPanelProps {
  /** The last run; `null` before the first one. */
  run: Run<unknown> | null;
  /** Shown before the first run. */
  idle?: ReactNode;
  /** Set while a run is going on, see `useTaskRunner`. `progress` is from 0 to 1. */
  running?: { progress: number; onCancel: () => void } | null;
  /** Moves the editor to a problem. Without it, positions are plain text. */
  onSelectPosition?: (position: Position, problem: ToolError) => void;
}

/** Outcome of a tool run: problems with their positions, or success and the time it took. */
export function StatusPanel({ run, idle, running, onSelectPosition }: StatusPanelProps) {
  const t = useTranslations("status");
  const format = useFormatter();

  if (running) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span>{t("running")}</span>
        <progress
          aria-label={t("progress")}
          value={running.progress}
          className="h-2 w-40 accent-primary"
        />
        <Button variant="outline" size="sm" onClick={running.onCancel}>
          {t("cancel")}
        </Button>
      </div>
    );
  }
  if (!run) return <p className="text-muted-foreground">{idle}</p>;

  const ms = run.durationMs;
  const duration =
    ms < 1000
      ? format.number(ms, { style: "unit", unit: "millisecond", maximumFractionDigits: 0 })
      : format.number(ms / 1000, { style: "unit", unit: "second", maximumFractionDigits: 1 });

  return (
    <div className="flex flex-col gap-2">
      {problemsOf(run.result).map((problem, index) => (
        <Problem key={index} problem={problem} onSelectPosition={onSelectPosition} />
      ))}
      {run.result.ok && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <CircleCheckIcon className="size-4 shrink-0 text-success" aria-hidden="true" />
          {ms < 1 ? t("doneFast") : t("done", { duration })}
        </p>
      )}
    </div>
  );
}

/** An error or a warning: what is wrong, where, and how to fix it. */
export function Problem({
  problem,
  onSelectPosition,
}: {
  problem: ToolError;
  onSelectPosition?: NonNullable<StatusPanelProps["onSelectPosition"]>;
}) {
  const t = useTranslations("status");
  const { Icon, className } = SEVERITIES[problem.severity];
  const { line, column = 1 } = problem;
  const where = line === undefined ? null : t("position", { line, column });

  return (
    <div className="flex items-start gap-2">
      <Icon className={`mt-0.5 size-4 shrink-0 ${className}`} aria-hidden="true" />
      <div className="min-w-0 wrap-anywhere">
        <p>
          <span className={`font-medium ${className}`}>{t(problem.severity)}:</span>{" "}
          {problem.message}{" "}
          {line !== undefined && onSelectPosition ? (
            <button
              type="button"
              className="rounded-sm underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              onClick={() => {
                onSelectPosition({ line, column }, problem);
              }}
            >
              {where}
            </button>
          ) : (
            where
          )}
        </p>
        {problem.hint && <p className="text-muted-foreground">{problem.hint}</p>}
      </div>
    </div>
  );
}
