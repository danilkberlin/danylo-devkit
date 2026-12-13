"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { useCommand } from "@/hooks/use-command";
import { clearLocalData } from "@/lib/local-data";
import { getTheme, resolveTheme, setTheme } from "@/lib/theme";
import { siteConfig } from "@/site.config";

/** Actions that are available on every page. */
export function useSiteCommands(): void {
  const t = useTranslations("palette");
  const router = useRouter();

  useCommand({
    id: "site.theme",
    label: t("toggleTheme"),
    keywords: [t("toggleThemeKeywords")],
    run: () => {
      setTheme(resolveTheme(getTheme()) === "dark" ? "light" : "dark");
    },
  });
  useCommand({
    id: "site.docs",
    label: t("openDocs"),
    run: () => {
      router.push("/docs");
    },
  });
  useCommand({
    id: "site.github",
    label: t("openGitHub"),
    run: () => {
      window.location.assign(siteConfig.repositoryUrl);
    },
  });
  useCommand({
    id: "site.clear-data",
    label: t("clearData"),
    keywords: [t("clearDataKeywords")],
    run: () => {
      const restore = clearLocalData();
      toast.success(t("cleared"), {
        description: t("clearedHint"),
        action: { label: t("undo"), onClick: restore },
      });
    },
  });
}
