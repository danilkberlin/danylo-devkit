"use client";

import { useTranslations } from "next-intl";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  clampRatio,
  DEFAULT_RATIO,
  getRatio,
  MAX_RATIO,
  MIN_RATIO,
  setRatio,
  subscribeToRatio,
} from "@/lib/split-ratio";
import { cn } from "@/lib/utils";

const KEYBOARD_STEP = 5;

interface Pane {
  /** Names the pane's tab on small screens. */
  label: string;
  content: ReactNode;
}

export type PaneName = "first" | "second";

interface SplitPaneProps {
  /** Tool id: the split position is saved per id. */
  id: string;
  first: Pane;
  second: Pane;
  /** `horizontal`: side by side. `vertical`: one above the other; needs a height from `className`. */
  orientation?: "horizontal" | "vertical";
  /** The pane shown on small screens. Without it, the component keeps track itself. */
  active?: PaneName;
  onActiveChange?: (pane: PaneName) => void;
  className?: string;
}

/**
 * Two panes with a draggable splitter from 768px up, tabs below that. Both panes stay
 * mounted in both layouts, so switching tabs or rotating a phone keeps their state.
 */
export function SplitPane({
  id,
  first,
  second,
  orientation = "horizontal",
  active,
  onActiveChange,
  className,
}: SplitPaneProps) {
  const t = useTranslations("toolPage");
  const savedRatio = useSyncExternalStore(
    subscribeToRatio,
    () => getRatio(id),
    () => DEFAULT_RATIO,
  );
  // Set only while dragging; saved on release.
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const ratio = dragRatio ?? savedRatio;

  const rootRef = useRef<HTMLDivElement>(null);
  const firstPaneId = useId();
  const isHorizontal = orientation === "horizontal";

  function ratioAt(event: PointerEvent): number | null {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return clampRatio(
      isHorizontal
        ? ((event.clientX - rect.left) / rect.width) * 100
        : ((event.clientY - rect.top) / rect.height) * 100,
    );
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    // Don't select text while dragging. This also cancels the default focus.
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragRatio(ratio);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (dragRatio === null) return;
    setDragRatio(ratioAt(event) ?? dragRatio);
  }

  function endDrag() {
    if (dragRatio === null) return;
    setRatio(id, dragRatio);
    setDragRatio(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = {
      [isHorizontal ? "ArrowLeft" : "ArrowUp"]: ratio - KEYBOARD_STEP,
      [isHorizontal ? "ArrowRight" : "ArrowDown"]: ratio + KEYBOARD_STEP,
      Home: MIN_RATIO,
      End: MAX_RATIO,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setRatio(id, next);
  }

  const paneClasses = "min-h-0 min-w-0 max-md:data-[state=inactive]:hidden";

  return (
    <Tabs
      ref={rootRef}
      defaultValue="first"
      value={active}
      onValueChange={(value) => onActiveChange?.(value as PaneName)}
      style={{ "--split": `${ratio}%` } as CSSProperties}
      className={cn(
        "min-w-0 md:grid md:gap-0",
        isHorizontal
          ? "md:grid-cols-[minmax(0,var(--split))_auto_minmax(0,1fr)]"
          : "md:grid-rows-[minmax(0,var(--split))_auto_minmax(0,1fr)]",
        className,
      )}
    >
      <TabsList className="w-full md:hidden">
        {/* The pane has our id instead of Radix's, because the splitter needs it too. */}
        <TabsTrigger value="first" aria-controls={firstPaneId}>
          {first.label}
        </TabsTrigger>
        <TabsTrigger value="second">{second.label}</TabsTrigger>
      </TabsList>
      <TabsContent id={firstPaneId} value="first" forceMount className={paneClasses}>
        {first.content}
      </TabsContent>
      <div
        role="separator"
        tabIndex={0}
        aria-label={t("resize", { first: first.label, second: second.label })}
        aria-controls={firstPaneId}
        aria-orientation={isHorizontal ? "vertical" : "horizontal"}
        aria-valuenow={ratio}
        aria-valuemin={MIN_RATIO}
        aria-valuemax={MAX_RATIO}
        data-dragging={dragRatio !== null || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        onDoubleClick={() => {
          setRatio(id, DEFAULT_RATIO);
        }}
        className={cn(
          "group hidden touch-none items-center justify-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:flex",
          isHorizontal ? "w-4 cursor-col-resize" : "h-4 cursor-row-resize",
        )}
      >
        <div
          className={cn(
            "rounded-full bg-border transition-colors group-hover:bg-ring group-data-dragging:bg-ring",
            isHorizontal ? "h-10 w-1" : "h-1 w-10",
          )}
        />
      </div>
      <TabsContent value="second" forceMount className={paneClasses}>
        {second.content}
      </TabsContent>
    </Tabs>
  );
}
