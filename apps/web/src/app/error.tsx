"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { siteConfig } from "@/site.config";

/**
 * Takes the place of a page that crashed; the header and footer stay. The message of the
 * error is not shown or put into the link: it can contain what the user typed.
 */
export default function ErrorPage({ error }: { error: unknown }) {
  const t = useTranslations("errorPage");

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
        <Button asChild variant="outline">
          <a href={siteConfig.reportBugUrl}>{t("reportBug")}</a>
        </Button>
      </div>
    </div>
  );
}
