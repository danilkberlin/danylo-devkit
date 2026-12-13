"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";
import type { SiteLink } from "@/site.config";

/** Whether `pathname` is the link's page or a page below it. */
export function isActive(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Looks of everything in the navigation, links or not. */
export const NAV_ITEM_CLASSES =
  "rounded-md text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

interface NavLinkProps extends Omit<ComponentProps<"a">, "href" | "children"> {
  link: SiteLink;
}

/** Navigation link: client-side for our pages, a plain link for other sites. */
export function NavLink({ link, className, ...props }: NavLinkProps) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const classes = cn(
    NAV_ITEM_CLASSES,
    "aria-[current]:font-medium aria-[current]:text-foreground",
    className,
  );

  if (!link.href.startsWith("/")) {
    return (
      <a href={link.href} className={classes} {...props}>
        {t(link.key)}
      </a>
    );
  }

  const current = pathname === link.href ? "page" : isActive(link.href, pathname);
  return (
    // No prefetch: these links are on every page and most visits don't follow them.
    <Link
      href={link.href}
      prefetch={false}
      aria-current={current || undefined}
      className={classes}
      {...props}
    >
      {t(link.key)}
    </Link>
  );
}
