import "./globals.css";

import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";

import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";
import { ThemeWatcher } from "@/components/theme-watcher";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { themeScript } from "@/lib/theme-script";
import { cn } from "@/lib/utils";
import { tools } from "@/registry/tools";
import { validateTools } from "@/registry/validate";
import { siteConfig } from "@/site.config";

// Fails the build when a tool manifest is invalid.
validateTools(tools);

export const metadata: Metadata = {
  title: siteConfig.name,
  description: siteConfig.description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script adds `dark` to <html> before React hydrates.
    <html
      lang="en"
      className={cn(GeistSans.variable, GeistMono.variable, "h-full antialiased")}
      suppressHydrationWarning
    >
      <head>
        <script id="theme-script" dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <ThemeWatcher />
        <TooltipProvider>
          <SiteHeader />
          {children}
          <SiteFooter />
        </TooltipProvider>
        <Toaster />
      </body>
    </html>
  );
}
