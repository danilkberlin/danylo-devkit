"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";

import { type ParsedTime, toIso, toRfc2822, toUnix } from "@devkit/tools-utils";

import { CopyButton } from "@/components/tool/actions/buttons";

const FORMATS = {
  s: "formatS",
  ms: "formatMs",
  us: "formatUs",
  ns: "formatNs",
  iso: "formatIso",
  rfc2822: "formatRfc2822",
} as const satisfies Record<ParsedTime["format"], string>;

/** A time in every format, each with a button to copy it. */
export function TimeDetails({ time, timeZone }: { time: ParsedTime; timeZone: string }) {
  const t = useTranslations("timestampConverter");
  const format = useFormatter();
  const now = useNow({ updateInterval: 1000 });
  const { ns } = time;
  const date = new Date(Number(toUnix(ns, "ms")));

  const rows = [
    {
      name: t("inZone", { timeZone }),
      value: format.dateTime(date, { dateStyle: "full", timeStyle: "long", timeZone }),
    },
    { name: t("isoZone", { timeZone }), value: toIso(ns, timeZone) },
    ...(timeZone === "UTC" ? [] : [{ name: t("isoUtc"), value: toIso(ns, "UTC") }]),
    { name: t("rfc2822"), value: toRfc2822(ns, timeZone) },
    { name: t("unixS"), value: toUnix(ns, "s") },
    { name: t("unixMs"), value: toUnix(ns, "ms") },
    { name: t("unixUs"), value: toUnix(ns, "us") },
    { name: t("unixNs"), value: toUnix(ns, "ns") },
  ];

  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        <div>
          <dt className="text-sm text-muted-foreground">{t("readAs")}</dt>
          <dd>{t(FORMATS[time.format])}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">{t("relative")}</dt>
          <dd>{format.relativeTime(date, now)}</dd>
        </div>
      </dl>
      <dl className="flex flex-col gap-3">
        {rows.map(({ name, value }) => (
          <div key={name} className="grid grid-cols-[1fr_auto] items-center gap-x-2">
            <dt className="text-sm text-muted-foreground">{name}</dt>
            <dd className="col-start-1 font-mono text-sm wrap-anywhere">{value}</dd>
            <dd className="col-start-2 row-span-2 row-start-1">
              <CopyButton
                text={value}
                aria-label={t("copyValue", { name })}
                variant="ghost"
                size="sm"
              />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
