import { ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";

import { isContainer, type JsonTree, keyOf, type NodeType, valueText } from "@devkit/tools-json";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Longer values are cut off; "Copy value" has all of it. */
const MAX_VALUE = 200;
const INDENT = 16;

const VALUE_CLASSES: Partial<Record<NodeType, string>> = {
  string: "text-syntax-string",
  number: "text-syntax-number",
  boolean: "text-syntax-keyword",
  null: "text-syntax-keyword",
};

interface TreeRowProps {
  id: string;
  tree: JsonTree;
  node: number;
  expanded: boolean;
  selected: boolean;
  matched: boolean;
  style: CSSProperties;
  onSelect: (node: number) => void;
  onToggle: (node: number) => void;
}

/** One value. The keyboard is handled by the tree, which keeps the focus. */
export function TreeRow({
  id,
  tree,
  node,
  expanded,
  selected,
  matched,
  style,
  onSelect,
  onToggle,
}: TreeRowProps) {
  const t = useTranslations("jsonTree");
  const type = tree.types[node] ?? "null";
  const size = tree.sizes[node] ?? 0;
  const depth = tree.depths[node] ?? 0;
  const parent = tree.parents[node] ?? -1;
  const index = tree.indexes[node] ?? 0;
  const key = keyOf(tree, node);
  const text = isContainer(tree, node)
    ? t(type === "object" ? "keys" : "items", { count: size })
    : valueText(tree, node);

  // Muted text has too little contrast on a colored row.
  const muted = matched || selected ? "text-foreground" : "text-muted-foreground";

  return (
    <div
      id={id}
      role="treeitem"
      aria-level={depth + 1}
      aria-setsize={parent === -1 ? 1 : tree.sizes[parent]}
      aria-posinset={index + 1}
      aria-expanded={size > 0 ? expanded : undefined}
      aria-selected={selected}
      style={{ ...style, paddingLeft: depth * INDENT + 4 }}
      onClick={() => {
        onSelect(node);
      }}
      className={cn(
        "absolute flex w-max min-w-full cursor-default items-center gap-1.5 pr-3 font-mono text-[13px] whitespace-pre",
        matched && "bg-warning/10",
        selected && "bg-accent ring-1 ring-ring ring-inset",
      )}
    >
      {size > 0 ? (
        <span
          data-testid="toggle"
          onClick={(event) => {
            event.stopPropagation();
            onToggle(node);
          }}
          className="flex size-6 shrink-0 items-center justify-center text-muted-foreground"
        >
          <ChevronRightIcon className={cn("size-4", expanded && "rotate-90")} aria-hidden="true" />
        </span>
      ) : (
        <span className="size-6 shrink-0" />
      )}
      {parent !== -1 && (
        <span className={key === null ? muted : "text-syntax-property"}>
          {/* Escaped like the values: a line break in a key would need a second line. */}
          {cut(key === null ? String(index) : JSON.stringify(key).slice(1, -1))}:
        </span>
      )}
      <span className={VALUE_CLASSES[type] ?? muted}>{cut(text)}</span>
      <Badge variant="outline" className={cn("h-4 px-1.5 text-[11px]", muted)}>
        {type}
      </Badge>
    </div>
  );
}

function cut(text: string): string {
  return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}…` : text;
}
