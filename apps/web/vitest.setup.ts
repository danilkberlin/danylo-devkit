import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterAll, afterEach } from "vitest";

// Vitest globals are off, so Testing Library can't register its own cleanup.
afterEach(() => {
  cleanup();
});

// Radix UI uses these browser APIs, which jsdom doesn't implement. Some test files
// run in the Node environment, where there is no DOM at all.
if (typeof window !== "undefined") {
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const stubs = {
    scrollIntoView: () => undefined,
    hasPointerCapture: () => false,
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
  };
  for (const [name, value] of Object.entries(stubs)) {
    if (!(name in Element.prototype)) Object.defineProperty(Element.prototype, name, { value });
  }
  // CodeMirror measures text: everything is at 0,0.
  Range.prototype.getClientRects = () => document.createElement("div").getClientRects();
  Range.prototype.getBoundingClientRect = () => new DOMRect();

  // Libraries leave timers behind that unmounting doesn't clear: sonner removes a closed toast
  // 200 ms later. Once jsdom is gone, such a timer fails with "window is not defined", so stop
  // what is left at the end of each test file.
  const { setTimeout: startTimer, clearTimeout: stopTimer } = globalThis;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const trackedSetTimeout = (...args: Parameters<typeof setTimeout>) => {
    const timer = startTimer(...args);
    timers.add(timer);
    return timer;
  };
  globalThis.setTimeout = Object.assign(trackedSetTimeout, startTimer);
  afterAll(() => {
    timers.forEach((timer) => {
      stopTimer(timer);
    });
  });
}
