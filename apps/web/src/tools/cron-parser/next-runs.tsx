"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { type CronExpression, type CronRun, nextRuns } from "@devkit/tools-devops";
import { toIso } from "@devkit/tools-utils";

import { CopyButton } from "@/components/tool/actions/buttons";
import { Badge } from "@/components/ui/badge";

interface NextRunsProps {
  expression: CronExpression;
  timeZone: string;
  count: number;
}

/** When an expression runs next. The list moves on as soon as a run is over. */
export function NextRuns({ expression, timeZone, count }: NextRunsProps) {
  const t = useTranslations("cronParser");
  const format = useFormatter();
  const now = useNow({ updateInterval: 1000 });
  // Not `now`: the runs stay the same until the first one is over.
  const [from, setFrom] = useState(() => now.getTime());
  const runs = useMemo(
    () => nextRuns(expression, { timeZone, from, count }),
    [expression, timeZone, from, count],
  );
  const [first] = runs;
  if (first && first.ms <= now.getTime()) setFrom(now.getTime());

  if (!first) return <p className="text-muted-foreground">{t("noRuns")}</p>;

  const iso = ({ ms }: CronRun) => toIso(BigInt(ms) * 1_000_000n, timeZone);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{t("inZone", { timeZone })}</p>
        <CopyButton text={() => runs.map(iso).join("\n")} label={t("copyRuns")} size="sm" />
      </div>
      <ol aria-label={t("result")} className="flex flex-col divide-y">
        {runs.map((run) => (
          <li key={run.ms} className="flex flex-col gap-0.5 py-2 first:pt-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <time dateTime={iso(run)} className="font-medium tabular-nums">
                {format.dateTime(run.ms, {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  hourCycle: "h23",
                  timeZone,
                  timeZoneName: "short",
                })}
              </time>
              <span className="text-sm text-muted-foreground">
                {format.relativeTime(run.ms, now)}
              </span>
            </div>
            {run.kind !== "normal" && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge variant="info">{t("clockChange")}</Badge>
                {t(run.kind)}
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
