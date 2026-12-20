"use client";

import { useTranslations } from "next-intl";

import type { CheckArea, HeaderCheck } from "@devkit/tools-http";

import { StatusIcon } from "./status-icon";

interface CheckListProps {
  area: CheckArea;
  checks: readonly HeaderCheck[];
  /** Shows a line of the pasted text. */
  onSelectLine: (line: number) => void;
}

/** The results of one area, such as security, with what to do. */
export function CheckList({ area, checks, onSelectLine }: CheckListProps) {
  const t = useTranslations("headersAnalyzer");
  const items = checks.filter((check) => check.area === area);
  if (items.length === 0) return null;
  const id = `headers-${area}`;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="text-sm font-medium">
        {t(`areas.${area}`)}
      </h3>
      <ul className="flex flex-col gap-2 text-sm">
        {items.map((check, i) => (
          <li key={`${check.id}-${i}`} className="flex items-start gap-2">
            <StatusIcon status={check.status} />
            <div className="min-w-0 wrap-anywhere">
              <p>
                <span className="sr-only">{t(`status.${check.status}`)}: </span>
                {check.title}{" "}
                {check.line !== null && (
                  <button
                    type="button"
                    className="rounded-sm text-muted-foreground underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    onClick={() => {
                      if (check.line !== null) onSelectLine(check.line);
                    }}
                  >
                    {t("line", { line: check.line })}
                  </button>
                )}
              </p>
              <p className="text-muted-foreground">{check.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
