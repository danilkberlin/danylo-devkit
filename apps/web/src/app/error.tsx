"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { ReportBugLink } from "@/components/report-bug-link";
import { Button } from "@/components/ui/button";
import { getTool } from "@/registry";

/**
 * Takes the place of a page that crashed; the header and footer stay. The message of the
 * error is not shown or put into the link: it can contain what the user typed.
 */
export default function ErrorPage({ error }: { error: unknown }) {
  const t = useTranslations("errorPage");
  const tool = getTool(/^\/tools\/([^/]+)/.exec(usePathname())?.[1] ?? "");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center"
    >
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">{t("title")}</h1>
        <p className="text-balance text-muted-foreground">{t("text")}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {/* Not `retry()`: it can't load code again that failed to load. */}
        <Button
          onClick={() => {
            window.location.reload();
          }}
        >
          {t("reload")}
        </Button>
        <ReportBugLink tool={tool}>{t("reportBug")}</ReportBugLink>
      </div>
    </div>
  );
}
