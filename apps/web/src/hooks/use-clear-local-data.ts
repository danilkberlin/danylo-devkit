"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { clearLocalData } from "@/lib/local-data";

/** Deletes everything the site saved in this browser, and offers to undo it. */
export function useClearLocalData(): () => void {
  const t = useTranslations("localData");

  return () => {
    const restore = clearLocalData();
    toast.success(t("cleared"), {
      description: t("clearedHint"),
      action: { label: t("undo"), onClick: restore },
    });
  };
}
