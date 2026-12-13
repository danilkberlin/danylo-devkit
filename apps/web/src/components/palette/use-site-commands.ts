"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { useClearLocalData } from "@/hooks/use-clear-local-data";
import { useCommand } from "@/hooks/use-command";
import { getTheme, resolveTheme, setTheme } from "@/lib/theme";
import { siteConfig } from "@/site.config";

/** Actions that are available on every page. */
export function useSiteCommands(): void {
  const t = useTranslations("palette");
  const tData = useTranslations("localData");
  const router = useRouter();
  const clearLocalData = useClearLocalData();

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
    label: tData("clear"),
    keywords: [t("clearDataKeywords")],
    run: clearLocalData,
  });
}
