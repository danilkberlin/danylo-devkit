import Link from "next/link";
import { useTranslations } from "next-intl";

import type { Heading } from "@/lib/docs/compile";
import type { DocNode, DocPage } from "@/lib/docs/source";
import { cn } from "@/lib/utils";

const LINK =
  "block rounded-md px-2 py-1.5 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

interface TreeProps {
  nodes: readonly DocNode[];
  currentHref: string;
}

function Tree({ nodes, currentHref }: TreeProps) {
  return (
    <ul className="flex flex-col">
      {nodes.map(({ page, children }) => (
        <li key={page.href}>
          <Link
            href={page.href}
            prefetch={false}
            aria-current={page.href === currentHref ? "page" : undefined}
            className={cn(
              LINK,
              "aria-[current]:bg-muted aria-[current]:font-medium aria-[current]:text-foreground",
            )}
          >
            {page.title}
          </Link>
          {children.length > 0 && (
            <div className="ml-2 border-l pl-2">
              <Tree nodes={children} currentHref={currentHref} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** All docs pages: a column on large screens, a disclosure above the page on small ones. */
export function DocsSidebar({ docs, currentHref }: { docs: DocNode; currentHref: string }) {
  const t = useTranslations("docs");
  // The start page is a sibling of the top-level sections.
  const nodes = [{ page: docs.page, children: [] }, ...docs.children];

  return (
    <>
      <details className="rounded-lg border lg:hidden">
        <summary className="rounded-lg px-4 py-2 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {t("allPages")}
        </summary>
        <nav aria-label={t("sidebar")} className="border-t p-2">
          <Tree nodes={nodes} currentHref={currentHref} />
        </nav>
      </details>
      <nav
        aria-label={t("sidebar")}
        className="sticky top-22 hidden max-h-[calc(100dvh-7rem)] self-start overflow-y-auto p-1 lg:block"
      >
        <Tree nodes={nodes} currentHref={currentHref} />
      </nav>
    </>
  );
}

/** Links to the sections of the page. Large screens only. */
export function TableOfContents({ headings }: { headings: readonly Heading[] }) {
  const t = useTranslations("docs");

  return (
    <nav
      aria-labelledby="toc-title"
      className="sticky top-22 hidden max-h-[calc(100dvh-7rem)] self-start overflow-y-auto p-1 xl:block"
    >
      <p id="toc-title" className="px-2 py-1.5 text-sm font-medium">
        {t("onThisPage")}
      </p>
      <ul>
        {headings.map(({ id, text, level }) => (
          <li key={id} className={level === 3 ? "pl-3" : undefined}>
            <a href={`#${id}`} className={LINK}>
              {text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Links to the pages before and after this one, in sidebar order. */
export function DocsPager({ previous, next }: { previous?: DocPage; next?: DocPage }) {
  const t = useTranslations("docs");
  const links = [
    { label: t("previous"), page: previous, className: "" },
    { label: t("next"), page: next, className: "sm:col-start-2 sm:text-right" },
  ];

  return (
    <nav aria-label={t("pager")} className="grid gap-4 sm:grid-cols-2">
      {links.map(
        ({ label, page, className }) =>
          page && (
            <Link
              key={page.href}
              href={page.href}
              className={cn(
                "flex flex-col rounded-lg border p-4 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                className,
              )}
            >
              <span className="text-sm text-muted-foreground">{label}</span>
              <span className="font-medium">{page.title}</span>
            </Link>
          ),
      )}
    </nav>
  );
}
