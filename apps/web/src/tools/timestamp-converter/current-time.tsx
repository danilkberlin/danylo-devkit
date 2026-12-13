"use client";

import { useNow, useTranslations } from "next-intl";

import { CopyButton } from "@/components/tool/actions/buttons";
import { Button } from "@/components/ui/button";

/** The current Unix time, which changes every second. */
export function CurrentTime({ onUse }: { onUse: (seconds: string) => void }) {
  const t = useTranslations("timestampConverter");
  const now = useNow({ updateInterval: 1000 });
  const seconds = String(Math.floor(now.getTime() / 1000));

  return (
    <div className="flex flex-col gap-2 border-t pt-4">
      <p className="text-sm font-medium">{t("currentTime")}</p>
      <div className="flex flex-wrap items-center gap-2">
        <span data-testid="current-time" className="mr-2 font-mono text-lg tabular-nums">
          {seconds}
        </span>
        <CopyButton text={() => currentSeconds()} aria-label={t("copyNow")} size="sm" />
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            onUse(currentSeconds());
          }}
        >
          {t("useNow")}
        </Button>
      </div>
    </div>
  );
}

/** Exact at the moment of the click: the shown one can be up to a second old. */
function currentSeconds(): string {
  return String(Math.floor(Date.now() / 1000));
}
