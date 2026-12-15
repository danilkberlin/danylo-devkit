"use client";

import { CheckIcon, EyeIcon, EyeOffIcon, LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ComponentProps, useState } from "react";

import type { EnvDuplicate, EnvEntry } from "@devkit/tools-devops";

import { CopyButton, DownloadButton } from "@/components/tool/actions/buttons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import {
  type Comparison,
  isDifference,
  type Row,
  type Side,
  SIDES,
  type Status,
} from "./compare-files";
import { writeReport } from "./report";

/** More rows would make the page slow. */
export const MAX_ROWS = 1000;

const STATUSES = {
  missing: { count: "missingCount", badge: "destructive" },
  extra: { count: "extraCount", badge: "info" },
  different: { count: "differentCount", badge: "warning" },
  same: { count: "sameCount", badge: "outline" },
  inBoth: { count: "inBothCount", badge: "outline" },
} as const satisfies Record<
  Status,
  { count: string; badge: ComponentProps<typeof Badge>["variant"] }
>;

interface ComparisonTableProps {
  comparison: Comparison;
  files: Record<Side, string>;
  namesOnly: boolean;
  onlyDifferences: boolean;
}

/**
 * Every variable with its state in both files. Values are hidden until each one is revealed.
 * Give it a new `key` for new files, so that nothing stays revealed.
 */
export function ComparisonTable({
  comparison,
  files,
  namesOnly,
  onlyDifferences,
}: ComparisonTableProps) {
  const t = useTranslations("envDiff");
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const { counts, duplicates } = comparison;

  if (comparison.rows.length === 0) return <p>{t("noVariables")}</p>;

  const rows = onlyDifferences
    ? comparison.rows.filter(({ status }) => isDifference(status))
    : comparison.rows;
  const shown = rows.slice(0, MAX_ROWS);
  const statuses: Status[] = namesOnly
    ? ["missing", "extra", "inBoth"]
    : ["missing", "extra", "different", "same"];
  const duplicatesByName = {
    left: new Map(duplicates.left.map((duplicate) => [duplicate.name, duplicate])),
    right: new Map(duplicates.right.map((duplicate) => [duplicate.name, duplicate])),
  };
  const report = writeReport(comparison, files, t);

  const toggle = (key: string) => {
    const next = new Set(revealed);
    if (!next.delete(key)) next.add(key);
    setRevealed(next);
  };

  return (
    <section aria-label={t("comparison")} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <ul aria-label={t("counts")} className="flex flex-wrap gap-2">
          {statuses.map((status) => (
            <li key={status}>
              <Badge variant={STATUSES[status].badge}>
                {t(STATUSES[status].count, { count: counts[status] })}
              </Badge>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <CopyButton size="sm" text={report} label={t("copyReport")} />
          <DownloadButton
            size="sm"
            text={report}
            filename="env-diff.md"
            mimeType="text/markdown"
            aria-label={t("downloadReport")}
          />
        </div>
      </div>
      {!comparison.rows.some(({ status }) => isDifference(status)) && (
        <p>{namesOnly ? t("noNameDifferences") : t("noDifferences")}</p>
      )}
      {rows.length > MAX_ROWS && (
        <p className="text-sm text-muted-foreground">{t("tooMany", { limit: MAX_ROWS })}</p>
      )}
      {shown.length > 0 && (
        // Scrolls sideways on small screens, also with the keyboard. `relative` keeps the hidden
        // labels inside, which would widen the page.
        <div
          role="group"
          aria-label={t("comparison")}
          tabIndex={0}
          className="relative overflow-x-auto rounded-lg border outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <table className="w-full min-w-[40rem] table-fixed text-left text-sm">
            <thead className="text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="w-[30%] px-3 py-2 font-medium">
                  {t("variable")}
                </th>
                {SIDES.map((side) => (
                  <th key={side} scope="col" className="px-3 py-2 font-medium wrap-anywhere">
                    {files[side]}
                  </th>
                ))}
                <th scope="col" className="w-28 px-3 py-2 font-medium">
                  {t("status")}
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.name} className="border-b align-top last:border-0">
                  <th scope="row" className="px-3 py-2 font-medium">
                    <VariableName row={row} />
                  </th>
                  {SIDES.map((side) => (
                    <td key={side} className="px-3 py-2">
                      <Cell
                        entry={row[side]}
                        duplicate={duplicatesByName[side].get(row.name)}
                        file={files[side]}
                        namesOnly={namesOnly}
                        revealed={revealed.has(`${side}:${row.name}`)}
                        onToggle={() => {
                          toggle(`${side}:${row.name}`);
                        }}
                      />
                    </td>
                  ))}
                  <td className="px-3 py-2">
                    <Badge variant={STATUSES[row.status].badge}>{t(row.status)}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function VariableName({ row }: { row: Row }) {
  const t = useTranslations("envDiff");

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <code className="wrap-anywhere">{row.name}</code>
      {row.secret && (
        <Badge variant="secondary" title={t("secretHint")}>
          <LockIcon aria-hidden="true" />
          {t("secret")}
        </Badge>
      )}
    </div>
  );
}

interface CellProps {
  entry: EnvEntry | null;
  duplicate: EnvDuplicate | undefined;
  file: string;
  namesOnly: boolean;
  revealed: boolean;
  onToggle: () => void;
}

/** A variable in one of the files. */
function Cell({ entry, duplicate, file, namesOnly, revealed, onToggle }: CellProps) {
  const t = useTranslations("envDiff");

  if (!entry) return <span className="text-muted-foreground">{t("notSet")}</span>;

  const label = t(revealed ? "hideValue" : "showValue", { name: entry.name, file });
  const Icon = revealed ? EyeOffIcon : EyeIcon;
  return (
    <div className="flex flex-col gap-1">
      {namesOnly ? (
        <span className="flex items-center gap-1.5">
          <CheckIcon className="size-4 text-success" aria-hidden="true" />
          {t("set")}
        </span>
      ) : entry.value === "" ? (
        <span className="text-muted-foreground">{t("empty")}</span>
      ) : (
        <div className="flex items-start gap-1">
          {revealed ? (
            <code className="max-h-40 min-w-0 overflow-y-auto wrap-anywhere whitespace-pre-wrap">
              {entry.value}
            </code>
          ) : (
            <span>
              <span aria-hidden="true">••••••</span>
              <span className="sr-only">{t("hidden")}</span>
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={label}
            title={label}
            onClick={onToggle}
          >
            <Icon aria-hidden="true" />
          </Button>
        </div>
      )}
      {duplicate && (
        <span className="text-xs text-warning">
          {t("lines", { lines: duplicate.lines.join(", ") })}
        </span>
      )}
    </div>
  );
}
