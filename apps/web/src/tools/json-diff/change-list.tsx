"use client";

import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ComponentProps, type KeyboardEvent, useId } from "react";

import type { Change, ChangeType, JsonDiff, Place } from "@devkit/tools-json";

import { useVirtualRows } from "@/components/json-tree/use-virtual-rows";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** In pixels: the path, the old value and the new value. */
const ROW_HEIGHT = 80;

/** With more rows, the list would be taller than browsers allow. */
export const MAX_ROWS = 200_000;

/** Longer values are cut off. */
const MAX_VALUE = 200;

const TYPES = {
  added: { label: "added", count: "addedCount", badge: "success" },
  removed: { label: "removed", count: "removedCount", badge: "destructive" },
  changed: { label: "changed", count: "changedCount", badge: "warning" },
  "type-changed": { label: "typeChanged", count: "typeChangedCount", badge: "warning" },
  moved: { label: "moved", count: "movedCount", badge: "info" },
} as const satisfies Record<
  ChangeType,
  { label: string; count: string; badge: ComponentProps<typeof Badge>["variant"] }
>;

/** These are shown even if there are none. */
const ALWAYS_COUNTED: readonly string[] = ["added", "removed", "changed"];

interface ChangeListProps {
  diff: JsonDiff;
  /** The texts that were compared. */
  left: string;
  right: string;
  /** Index of the change that the editors show. */
  selected: number | null;
  onSelect: (index: number) => void;
}

/** How many changes there are, and each with its old value above the new one. */
export function ChangeList({ diff, left, right, selected, onSelect }: ChangeListProps) {
  const t = useTranslations("jsonDiff");
  const id = useId();
  const { counts } = diff;
  const changes = diff.changes.length > MAX_ROWS ? diff.changes.slice(0, MAX_ROWS) : diff.changes;
  const { ref, onScroll, start, end, pageSize, reveal } = useVirtualRows(
    changes.length,
    ROW_HEIGHT,
  );

  if (changes.length === 0) return <p>{t("noChanges")}</p>;

  const select = (index: number) => {
    const next = Math.min(Math.max(index, 0), changes.length - 1);
    onSelect(next);
    reveal(next);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const current = selected ?? -1;
    const next = {
      ArrowDown: current + 1,
      ArrowUp: current - 1,
      PageDown: current + pageSize,
      PageUp: current - pageSize,
      Home: 0,
      End: changes.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
  };

  const rendered = Array.from({ length: Math.max(0, end - start) }, (_, index) => start + index);
  // The focus is on the selected row, so it has to exist, also when it is scrolled away.
  if (selected !== null && (selected < start || selected >= end)) rendered.push(selected);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <ul aria-label={t("counts")} className="flex flex-wrap gap-2">
          {(Object.keys(TYPES) as ChangeType[])
            .filter((type) => counts[type] > 0 || ALWAYS_COUNTED.includes(type))
            .map((type) => (
              <li key={type}>
                <Badge variant={TYPES[type].badge}>
                  {t(TYPES[type].count, { count: counts[type] })}
                </Badge>
              </li>
            ))}
        </ul>
        <div className="ml-auto flex items-center gap-1">
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {selected !== null && t("position", { position: selected + 1, count: changes.length })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={selected === null || selected === 0}
            onClick={() => {
              select((selected ?? 0) - 1);
            }}
          >
            <ChevronUpIcon data-icon="inline-start" aria-hidden="true" />
            {t("previous")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={selected === changes.length - 1}
            onClick={() => {
              select((selected ?? -1) + 1);
            }}
          >
            <ChevronDownIcon data-icon="inline-start" aria-hidden="true" />
            {t("next")}
          </Button>
        </div>
      </div>
      {diff.changes.length > MAX_ROWS && (
        <p className="text-sm text-muted-foreground">{t("tooMany", { limit: MAX_ROWS })}</p>
      )}
      <div
        ref={ref}
        role="listbox"
        aria-label={t("changes")}
        aria-activedescendant={selected === null ? undefined : `${id}-${selected}`}
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        className="max-h-80 overflow-y-auto rounded-lg border outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <div
          role="presentation"
          className="relative"
          style={{ height: changes.length * ROW_HEIGHT }}
        >
          {rendered.map((index) => {
            const change = changes[index];
            if (!change) return null;
            return (
              <div
                key={index}
                id={`${id}-${index}`}
                role="option"
                aria-selected={index === selected}
                aria-posinset={index + 1}
                aria-setsize={changes.length}
                style={{ top: index * ROW_HEIGHT, height: ROW_HEIGHT }}
                className={cn(
                  "absolute inset-x-0 cursor-pointer border-b px-3 py-2 text-sm hover:bg-muted/50",
                  index === selected && "bg-muted hover:bg-muted",
                )}
                onClick={() => {
                  select(index);
                }}
              >
                <ChangeDetails change={change} left={left} right={right} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ChangeDetails({ change, left, right }: { change: Change; left: string; right: string }) {
  const t = useTranslations("jsonDiff");
  const { type } = change;
  // What a moved value is hasn't changed, only where it is.
  const before = change.left && (type === "moved" ? change.left.path : preview(left, change.left));
  const after =
    change.right && (type === "moved" ? change.right.path : preview(right, change.right));

  return (
    <>
      <div className="flex items-center gap-2">
        <Badge variant={TYPES[type].badge}>{t(TYPES[type].label)}</Badge>
        <code className="truncate">{(change.right ?? change.left)?.path}</code>
      </div>
      {before !== null && <Value sign="−" label={t("before")} text={before} />}
      {after !== null && <Value sign="+" label={t("after")} text={after} />}
    </>
  );
}

function Value({ sign, label, text }: { sign: string; label: string; text: string }) {
  return (
    <div className="flex gap-2 font-mono text-xs leading-5">
      <span aria-hidden="true" className={sign === "+" ? "text-success" : "text-destructive"}>
        {sign}
      </span>
      <span className="sr-only">{label}</span>
      <span className="truncate whitespace-pre">{text}</span>
    </div>
  );
}

/** The start of a value, on one line. */
function preview(text: string, { start, end }: Place): string {
  // eslint-disable-next-line sonarjs/super-linear-regex -- the text is at most MAX_VALUE characters
  const value = text.slice(start, Math.min(end, start + MAX_VALUE)).replace(/\s*\n\s*/g, " ");
  return end - start > MAX_VALUE ? `${value}…` : value;
}
