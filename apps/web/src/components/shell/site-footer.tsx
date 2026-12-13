import { useTranslations } from "next-intl";

import { ClearDataButton } from "@/components/shell/clear-data-button";
import { NavLink } from "@/components/shell/nav-link";
import { siteConfig } from "@/site.config";

export function SiteFooter() {
  const t = useTranslations();

  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 md:flex-row md:items-center md:justify-between">
        <p className="text-sm text-muted-foreground">
          {t("site.description")}{" "}
          <a
            href={siteConfig.releasesUrl}
            className="rounded-sm whitespace-nowrap underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {t("site.version", { version: siteConfig.version })}
          </a>
        </p>
        <nav aria-label={t("nav.footer")} className="-mx-2 flex flex-wrap gap-x-1">
          {siteConfig.footerLinks.map((link) => (
            <NavLink key={link.key} link={link} className="px-2 py-1.5" />
          ))}
          <ClearDataButton />
        </nav>
      </div>
    </footer>
  );
}
