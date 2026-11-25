import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Danylo DevKit",
  description: "Privacy-first developer tools that run in your browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full font-sans antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
