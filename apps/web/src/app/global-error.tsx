"use client";

import "./globals.css";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { applyTheme, getTheme } from "@/lib/theme";
import { siteConfig } from "@/site.config";

// The messages come from the layout, which is what crashed. So this page is in English.
const TEXT = {
  title: "Something went wrong",
  text: "The site could not be shown. Reload the page to try again.",
  reload: "Reload page",
  reportBug: "Report bug",
};

/** The last resort: replaces the whole document when the root layout itself crashed. */
export default function GlobalError({ error }: { error: unknown }) {
  useEffect(() => {
    applyTheme(getTheme());
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <title>{`${TEXT.title} · ${siteConfig.name}`}</title>
        <main className="m-auto flex max-w-2xl flex-col items-center gap-6 px-4 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">{TEXT.title}</h1>
          <p className="text-muted-foreground">{TEXT.text}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              onClick={() => {
                window.location.reload();
              }}
            >
              {TEXT.reload}
            </Button>
            <Button asChild variant="outline">
              <a href={siteConfig.reportBugUrl}>{TEXT.reportBug}</a>
            </Button>
          </div>
        </main>
      </body>
    </html>
  );
}
