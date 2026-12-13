"use client";

import { ChevronDownIcon, ChevronUpIcon, FoldVerticalIcon, UnfoldVerticalIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useDeferredValue, useId, useMemo, useState } from "react";

import {
  buildTree,
  collapsibleNodes,
  copyableValue,
  jsonPath,
  type JsonTree,
  jsPath,
  MAX_TREE_NODES,
  searchTree,
  visibleNodes,
} from "@devkit/tools-json";

import { CopyButton } from "@/components/tool/actions/buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { TreeRow } from "./tree-row";
import { useVirtualRows } from "./use-virtual-rows";

const ROW_HEIGHT = 24;

interface JsonTreeViewProps {
  /** Valid JSON, or an empty string. */
  text: string;
  /** Names the tree for screen readers. */
  "aria-label": string;
  /** Shown when there is no JSON. */
  empty: string;
}

/** JSON as a tree to browse, search and copy from. Fills its container. */
export function JsonTreeView({ text, "aria-label": label, empty }: JsonTreeViewProps) {
  const t = useTranslations("jsonTree");
  const tree = useMemo(() => (text === "" ? null : buildTree(text)), [text]);

  if (!tree) {
    return (
      <p className="flex h-full items-center justify-center rounded-lg border p-4 text-center text-muted-foreground">
        {text === "" ? empty : t("tooLarge", { limit: MAX_TREE_NODES })}
      </p>
    );
  }
  return <LoadedTree tree={tree} label={label} />;
}

const NONE: ReadonlySet<number> = new Set();

function LoadedTree({ tree, label }: { tree: JsonTree; label: string }) {
  const t = useTranslations("jsonTree");
  const id = useId();
  const [shown, setShown] = useState({ tree, collapsed: NONE, selected: 0 });
  // Other JSON: start again from the top.
  if (shown.tree !== tree) setShown({ tree, collapsed: NONE, selected: 0 });
  const { collapsed, selected } = shown;
  const rows = useMemo(() => visibleNodes(tree, collapsed), [tree, collapsed]);
  const { ref, onScroll, start, end, pageSize, reveal } = useVirtualRows(rows.length, ROW_HEIGHT);

  const [query, setQuery] = useState("");
  // Searching a large tree takes longer than a keystroke.
  const searched = useDeferredValue(query);
  const matches = useMemo(() => searchTree(tree, searched), [tree, searched]);
  const matched = useMemo(() => new Set(matches), [matches]);

  const rowOf = (node: number, list: readonly number[] = rows) => {
    // `rows` is sorted, and can be very long.
    let low = 0;
    let high = list.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((list[middle] ?? 0) < node) low = middle + 1;
      else high = middle;
    }
    return low;
  };

  /** Selects a node, opens what it is in and scrolls to it. */
  const select = (node: number) => {
    const next = new Set(collapsed);
    let opened = false;
    for (let parent = tree.parents[node] ?? -1; parent !== -1; parent = tree.parents[parent] ?? -1)
      opened = next.delete(parent) || opened;
    setShown({ tree, collapsed: opened ? next : collapsed, selected: node });
    const list = opened ? visibleNodes(tree, next) : rows;
    // The list must have its new height before it can scroll there.
    requestAnimationFrame(() => {
      reveal(rowOf(node, list));
    });
  };

  const toggle = (node: number) => {
    if (!tree.sizes[node]) return;
    const next = new Set(collapsed);
    if (!next.delete(node)) next.add(node);
    setShown({ tree, collapsed: next, selected: node });
  };

  const goToMatch = (direction: 1 | -1) => {
    // Enter can come before the deferred search.
    const found = query === searched ? matches : searchTree(tree, query);
    const match =
      direction === 1
        ? (found.find((node) => node > selected) ?? found[0])
        : (found.findLast((node) => node < selected) ?? found.at(-1));
    if (match !== undefined) select(match);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const row = rowOf(selected);
    const open = Boolean(tree.sizes[selected]) && !collapsed.has(selected);
    const selectRow = (next: number) => {
      const node = rows[Math.min(Math.max(next, 0), rows.length - 1)];
      if (node !== undefined) select(node);
    };
    const actions: Record<string, () => void> = {
      ArrowDown: () => {
        selectRow(row + 1);
      },
      ArrowUp: () => {
        selectRow(row - 1);
      },
      ArrowRight: () => {
        if (open) selectRow(row + 1);
        else toggle(selected);
      },
      ArrowLeft: () => {
        if (open) toggle(selected);
        else select(Math.max(tree.parents[selected] ?? 0, 0));
      },
      Enter: () => {
        toggle(selected);
      },
      " ": () => {
        toggle(selected);
      },
      Home: () => {
        selectRow(0);
      },
      End: () => {
        selectRow(rows.length - 1);
      },
      PageDown: () => {
        selectRow(row + pageSize);
      },
      PageUp: () => {
        selectRow(row - pageSize);
      },
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  const selectedRow = rowOf(selected);
  const rendered = Array.from({ length: Math.max(0, end - start) }, (_, index) => start + index);
  // The focus is on the selected row, so it has to exist, also when it is scrolled away.
  if (selectedRow < start || selectedRow >= end) rendered.push(selectedRow);
  const path = jsonPath(tree, selected);
  const position = matched.has(selected) ? matches.indexOf(selected) + 1 : 0;

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <Input
          type="search"
          aria-label={t("search")}
          placeholder={t("search")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            goToMatch(event.shiftKey ? -1 : 1);
          }}
          className="flex-1 max-md:basis-full"
        />
        <span aria-live="polite" className="px-1 text-muted-foreground max-md:mr-auto">
          {searched !== "" &&
            (position > 0
              ? t("position", { position, count: matches.length })
              : t("matches", { count: matches.length }))}
        </span>
        <IconButton
          Icon={ChevronUpIcon}
          label={t("previous")}
          disabled={matches.length === 0}
          onClick={() => {
            goToMatch(-1);
          }}
        />
        <IconButton
          Icon={ChevronDownIcon}
          label={t("next")}
          disabled={matches.length === 0}
          onClick={() => {
            goToMatch(1);
          }}
        />
        <IconButton
          Icon={UnfoldVerticalIcon}
          label={t("expandAll")}
          onClick={() => {
            setShown({ tree, collapsed: NONE, selected });
          }}
        />
        <IconButton
          Icon={FoldVerticalIcon}
          label={t("collapseAll")}
          onClick={() => {
            setShown({ tree, collapsed: collapsibleNodes(tree), selected: 0 });
          }}
        />
      </div>
      <div
        ref={ref}
        role="tree"
        aria-label={label}
        aria-activedescendant={`${id}-${selected}`}
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        className="min-h-0 flex-1 overflow-auto rounded-lg border outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <div role="presentation" className="relative" style={{ height: rows.length * ROW_HEIGHT }}>
          {rendered.map((row) => {
            const node = rows[row];
            if (node === undefined) return null;
            return (
              <TreeRow
                key={node}
                id={`${id}-${node}`}
                tree={tree}
                node={node}
                expanded={!collapsed.has(node)}
                selected={node === selected}
                matched={matched.has(node)}
                style={{ top: row * ROW_HEIGHT, height: ROW_HEIGHT }}
                onSelect={select}
                onToggle={toggle}
              />
            );
          })}
        </div>
      </div>
      <div role="group" aria-label={t("selected")} className="flex flex-wrap items-center gap-1">
        <code className="min-w-0 flex-1 basis-32 truncate max-md:basis-full" title={path}>
          {path}
        </code>
        <CopyButton size="sm" label={t("copyValue")} text={() => copyableValue(tree, selected)} />
        <CopyButton size="sm" label={t("copyJsonPath")} text={path} />
        <CopyButton size="sm" label={t("copyJsPath")} text={() => jsPath(tree, selected)} />
      </div>
    </div>
  );
}

function IconButton({
  Icon,
  label,
  ...props
}: { Icon: typeof ChevronUpIcon; label: string } & Pick<
  React.ComponentProps<typeof Button>,
  "disabled" | "onClick"
>) {
  return (
    <Button type="button" variant="ghost" size="icon" aria-label={label} title={label} {...props}>
      <Icon aria-hidden="true" />
    </Button>
  );
}
