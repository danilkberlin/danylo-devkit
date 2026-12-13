"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { flushSync } from "react-dom";

import type { QueryParam } from "@devkit/tools-utils";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface Row extends QueryParam {
  /** Stays the same while the row is edited. */
  id: number;
}

/** Query parameters as rows of a name and a value that can be edited. */
export function QueryTable({
  rows,
  onChange,
  onAdd,
}: {
  rows: readonly Row[];
  onChange: (rows: Row[]) => void;
  onAdd: () => void;
}) {
  const t = useTranslations("urlEncoder");
  const list = useRef<HTMLUListElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  const edit = (id: number, change: Partial<QueryParam>) => {
    // Without `raw`, the parameter is encoded again.
    onChange(rows.map((row) => (row.id === id ? { ...row, ...change, raw: undefined } : row)));
  };

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">{t("params")}</h3>
      {rows.length === 0 && <p className="text-muted-foreground">{t("noParams")}</p>}
      <ul ref={list} aria-label={t("params")} className="flex flex-col gap-2">
        {rows.map((row, index) => (
          <li key={row.id} className="flex items-center gap-2">
            <Input
              aria-label={t("paramName", { number: index + 1 })}
              placeholder={t("name")}
              value={row.name}
              onChange={(event) => {
                edit(row.id, { name: event.target.value });
              }}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="min-w-0 flex-1 font-mono"
            />
            <Input
              aria-label={t("paramValue", { number: index + 1 })}
              placeholder={t("value")}
              value={row.value}
              onChange={(event) => {
                edit(row.id, { value: event.target.value });
              }}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="min-w-0 flex-2 font-mono"
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("removeParam", { number: index + 1 })}
              onClick={() => {
                onChange(rows.filter(({ id }) => id !== row.id));
                // The pressed button is gone: the keyboard focus needs a new place.
                addButton.current?.focus();
              }}
            >
              <XIcon aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      <Button
        ref={addButton}
        variant="outline"
        className="self-start"
        onClick={() => {
          flushSync(onAdd);
          list.current?.lastElementChild?.querySelector("input")?.focus();
        }}
      >
        <PlusIcon data-icon="inline-start" aria-hidden="true" />
        {t("addParam")}
      </Button>
    </section>
  );
}
