import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { LogoMark } from "@/components/shell/logo-mark";
import { MobileNav } from "@/components/shell/mobile-nav";
import { NavLink } from "@/components/shell/nav-link";
import { ThemeToggle } from "@/components/theme-toggle";
import { siteConfig } from "@/site.config";

interface SiteHeaderProps {
  /** Search button, next to the theme toggle. */
  search?: ReactNode;
  /** Language switcher, shown next to the theme toggle once there is a second locale. */
  localeSwitcher?: ReactNode;
}

export function SiteHeader({ search, localeSwitcher }: SiteHeaderProps) {
  const t = useTranslations("nav");

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-2 px-4 max-[22rem]:gap-1 max-[22rem]:px-3 md:gap-6">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md font-semibold tracking-tight whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <LogoMark className="size-6" />
          {siteConfig.name}
        </Link>
        <nav aria-label={t("main")} className="hidden items-center gap-1 md:flex">
          {siteConfig.headerLinks.map((link) => (
            <NavLink key={link.href} link={link} className="px-2 py-1.5" />
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 md:gap-2">
          {search}
          {localeSwitcher}
          <ThemeToggle />
          <MobileNav className="md:hidden" />
        </div>
      </div>
    </header>
  );
}
