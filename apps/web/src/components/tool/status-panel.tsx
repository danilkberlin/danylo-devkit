import { CircleCheckIcon, InfoIcon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";

import { type Position, problemsOf, type Severity, type ToolError } from "@devkit/core";

import { formatDuration, type Run } from "@/lib/timed";

const SEVERITIES: Record<Severity, { label: string; Icon: typeof InfoIcon; className: string }> = {
  error: { label: "Error", Icon: OctagonXIcon, className: "text-destructive" },
  warning: { label: "Warning", Icon: TriangleAlertIcon, className: "text-warning" },
  info: { label: "Info", Icon: InfoIcon, className: "text-info" },
};

interface StatusPanelProps {
  /** The last run; `null` before the first one. */
  run: Run<unknown> | null;
  /** Shown before the first run. */
  idle?: ReactNode;
  /** Moves the editor to a problem. Without it, positions are plain text. */
  onSelectPosition?: (position: Position) => void;
}

/** Outcome of a tool run: problems with their positions, or success and the time it took. */
export function StatusPanel({ run, idle, onSelectPosition }: StatusPanelProps) {
  if (!run) return <p className="text-muted-foreground">{idle}</p>;

  return (
    <div className="flex flex-col gap-2">
      {problemsOf(run.result).map((problem, index) => (
        <Problem key={index} problem={problem} onSelectPosition={onSelectPosition} />
      ))}
      {run.result.ok && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <CircleCheckIcon className="size-4 shrink-0 text-success" aria-hidden="true" />
          Done in {formatDuration(run.durationMs)}
        </p>
      )}
    </div>
  );
}

function Problem({
  problem,
  onSelectPosition,
}: {
  problem: ToolError;
  onSelectPosition: StatusPanelProps["onSelectPosition"];
}) {
  const { label, Icon, className } = SEVERITIES[problem.severity];
  const { line, column = 1 } = problem;
  const where = line === undefined ? null : `Line ${line}, column ${column}`;

  return (
    <div className="flex items-start gap-2">
      <Icon className={`mt-0.5 size-4 shrink-0 ${className}`} aria-hidden="true" />
      <div className="min-w-0 wrap-anywhere">
        <p>
          <span className={`font-medium ${className}`}>{label}:</span> {problem.message}{" "}
          {line !== undefined && onSelectPosition ? (
            <button
              type="button"
              className="rounded-sm underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              onClick={() => {
                onSelectPosition({ line, column });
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
