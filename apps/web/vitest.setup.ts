import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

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
}
