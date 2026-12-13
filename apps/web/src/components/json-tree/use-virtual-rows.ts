import { useLayoutEffect, useRef, useState } from "react";

/** Rows rendered above and below the visible ones, so that scrolling shows no gaps. */
const OVERSCAN = 10;

/** Renders only the visible part of a long list whose rows all have the same height. */
export function useVirtualRows(count: number, rowHeight: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, height: 0 });

  const measure = () => {
    const element = ref.current;
    if (element) setView({ top: element.scrollTop, height: element.clientHeight });
  };

  useLayoutEffect(() => {
    if (!ref.current) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
    };
  }, []);

  return {
    /** For the element that scrolls. */
    ref,
    onScroll: measure,
    /** The rows to render, `end` not included. */
    start: Math.max(0, Math.min(count, Math.floor(view.top / rowHeight)) - OVERSCAN),
    end: Math.min(count, Math.ceil((view.top + view.height) / rowHeight) + OVERSCAN),
    /** How many rows fit. */
    pageSize: Math.max(1, Math.floor(view.height / rowHeight)),
    /** Scrolls as little as possible to show a row. */
    reveal: (row: number) => {
      const element = ref.current;
      if (!element) return;
      const top = row * rowHeight;
      const lowest = top + rowHeight - element.clientHeight;
      element.scrollTop = Math.min(top, Math.max(lowest, element.scrollTop));
    },
  };
}
