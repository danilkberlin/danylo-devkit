"use client";

import { useTranslations } from "next-intl";

import type { HeaderAnalysis } from "@devkit/tools-http";

const GRADE_CLASSES: Record<HeaderAnalysis["grade"], string> = {
  A: "border-success text-success",
  B: "border-success text-success",
  C: "border-warning text-warning",
  D: "border-warning text-warning",
  F: "border-destructive text-destructive",
};

/** The indicative score, with the disclaimer right next to it. */
export function ScoreCard({ analysis }: { analysis: HeaderAnalysis }) {
  const t = useTranslations("headersAnalyzer");
  const counts = { fail: 0, warn: 0, pass: 0 };
  for (const { status } of analysis.checks) if (status !== "info") counts[status]++;

  return (
    <section
      aria-labelledby="headers-score"
      className="flex items-start gap-4 rounded-lg border p-3"
    >
      <p
        className={`flex size-14 shrink-0 items-center justify-center rounded-full border-2 text-2xl font-semibold ${GRADE_CLASSES[analysis.grade]}`}
        aria-hidden="true"
      >
        {analysis.grade}
      </p>
      <div className="flex min-w-0 flex-col gap-1 text-sm">
        <h3 id="headers-score" className="font-medium" data-testid="score">
          {t("score", { grade: analysis.grade, score: analysis.score })}
        </h3>
        <p>{t("counts", counts)}</p>
        <p className="text-muted-foreground">{t("disclaimer")}</p>
      </div>
    </section>
  );
}
