"use client";

import { useTranslations } from "next-intl";

import { HEADER_CATEGORIES, type HeaderGroup } from "@devkit/tools-http";

interface HeaderListProps {
  groups: readonly HeaderGroup[];
  onSelectLine: (line: number) => void;
}

/** Each header with what it does, by category. Headers that the tool doesn't know come last. */
export function HeaderList({ groups, onSelectLine }: HeaderListProps) {
  const t = useTranslations("headersAnalyzer");
  const sections = [...HEADER_CATEGORIES, "other" as const]
    .map((category) => ({
      category,
      items: groups.filter((group) => (group.info?.category ?? "other") === category),
    }))
    .filter(({ items }) => items.length > 0);

  return (
    <section aria-labelledby="headers-all" className="flex flex-col gap-3">
      <h3 id="headers-all" className="text-sm font-medium">
        {t("headers", { count: groups.length })}
      </h3>
      {sections.map(({ category, items }) => (
        <div key={category} className="flex flex-col gap-2">
          <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {t(`categories.${category}`)}
          </h4>
          <dl className="flex flex-col gap-2 text-sm">
            {items.map((group) => (
              <div key={group.key} className="rounded-lg border p-2">
                <dt className="flex flex-wrap items-baseline gap-x-2">
                  <button
                    type="button"
                    className="font-mono font-medium underline-offset-2 hover:underline"
                    aria-label={t("showHeader", { name: group.name, line: group.lines[0] ?? 1 })}
                    onClick={() => {
                      onSelectLine(group.lines[0] ?? 1);
                    }}
                  >
                    {group.name}
                  </button>
                  {group.values.length > 1 && (
                    <span className="text-xs text-muted-foreground">
                      {t("times", { count: group.values.length })}
                    </span>
                  )}
                </dt>
                <dd className="flex flex-col gap-1">
                  {group.values.map((value, i) => (
                    <code key={i} className="font-mono text-xs break-all text-muted-foreground">
                      {value === "" ? t("emptyValue") : value}
                    </code>
                  ))}
                  <p>
                    {group.info?.description ?? t("unknown")}{" "}
                    {group.info && (
                      <a
                        href={group.info.link}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary underline underline-offset-2"
                      >
                        {t("learnMore", { name: group.info.name })}
                      </a>
                    )}
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </section>
  );
}
