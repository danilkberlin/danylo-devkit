import "./globals.css";

import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";

import { CommandPalette } from "@/components/palette/command-palette";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";
import { CONTENT_ID, SkipLink } from "@/components/shell/skip-link";
import { ThemeWatcher } from "@/components/theme-watcher";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { currentLocale } from "@/i18n/config";
import { getDocPages } from "@/lib/docs";
import { themeScript } from "@/lib/theme-script";
import { cn } from "@/lib/utils";
import { tools } from "@/registry/tools";
import { validateTools } from "@/registry/validate";
import { siteConfig } from "@/site.config";

// Fails the build when a tool manifest is invalid.
validateTools(tools);

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("site");
  return { title: siteConfig.name, description: t("description") };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script adds `dark` to <html> before React hydrates.
    <html
      lang={currentLocale}
      className={cn(GeistSans.variable, GeistMono.variable, "h-full antialiased")}
      suppressHydrationWarning
    >
      <head>
        <script id="theme-script" dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <ThemeWatcher />
        <NextIntlClientProvider>
          <TooltipProvider>
            <SkipLink />
            <SiteHeader
              search={
                <CommandPalette
                  tools={tools}
                  docs={getDocPages().map(({ title, href }) => ({ title, href }))}
                />
              }
            />
            {/* Focusable, so that the skip link moves the keyboard focus here. */}
            <main id={CONTENT_ID} tabIndex={-1} className="flex flex-1 flex-col outline-none">
              {children}
            </main>
            <SiteFooter />
          </TooltipProvider>
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
