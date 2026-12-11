"use client";

import { MenuIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { NavLink } from "@/components/shell/nav-link";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { siteConfig } from "@/site.config";

/** Menu button and navigation drawer for small screens. */
export function MobileNav({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close on any route change, including the browser's back button.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setOpen(false);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("openMenu")} className={className}>
          <MenuIcon aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>{t("menu")}</SheetTitle>
          <SheetDescription className="sr-only">{t("siteNavigation")}</SheetDescription>
        </SheetHeader>
        <nav aria-label={t("mobile")} className="flex flex-col gap-1 px-2">
          {siteConfig.headerLinks.map((link) => (
            <NavLink
              key={link.href}
              link={link}
              className="px-2 py-2.5 text-base"
              onClick={() => {
                // Also covers links to the current page, which don't change the route.
                setOpen(false);
              }}
            />
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
