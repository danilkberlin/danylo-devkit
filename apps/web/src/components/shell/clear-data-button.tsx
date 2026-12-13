"use client";

import { useTranslations } from "next-intl";

import { NAV_ITEM_CLASSES } from "@/components/shell/nav-link";
import { useClearLocalData } from "@/hooks/use-clear-local-data";
import { cn } from "@/lib/utils";

/** Footer button, styled like the links next to it. */
export function ClearDataButton() {
  const t = useTranslations("localData");

  return (
    <button
      type="button"
      onClick={useClearLocalData()}
      className={cn(NAV_ITEM_CLASSES, "px-2 py-1.5")}
    >
      {t("clear")}
    </button>
  );
}
