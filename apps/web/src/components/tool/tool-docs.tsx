import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

interface ToolDocsProps {
  /** The "How to use" section of the tool's docs. */
  children: ReactNode;
  /** The tool's full docs page. */
  href: string;
}

/** Short instructions below the tool, collapsed until the user opens them. */
export function ToolDocs({ children, href }: ToolDocsProps) {
  const t = useTranslations("toolPage");

  return (
    <details className="rounded-lg border">
      <summary className="rounded-lg px-4 py-3 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        {t("howToUse")}
      </summary>
      <div className="flex flex-col gap-5 border-t p-4">
        {/* The docs are written in English only. */}
        <div lang="en" className="prose">
          {children}
        </div>
        <Link
          href={href}
          className="self-start rounded-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {t("fullDocumentation")}
        </Link>
      </div>
    </details>
  );
}
