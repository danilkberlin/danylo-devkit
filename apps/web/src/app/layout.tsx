import "./globals.css";

import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";

import { ThemeWatcher } from "@/components/theme-watcher";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { themeScript } from "@/lib/theme-script";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Danylo DevKit",
  description: "Privacy-first developer tools that run in your browser.",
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
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster />
      </body>
    </html>
  );
}
