import { vi } from "vitest";

import type { ResolvedTheme } from "@/lib/theme";

/**
 * jsdom has no `matchMedia`. Installs one that answers `(prefers-color-scheme: dark)`
 * and returns a function that switches the OS theme and fires `change`.
 * Undo with `vi.unstubAllGlobals()`.
 */
export function mockSystemTheme(initial: ResolvedTheme): (theme: ResolvedTheme) => void {
  let dark = initial === "dark";
  const listeners = new Set<() => void>();

  const media = {
    get matches() {
      return dark;
    },
    media: "(prefers-color-scheme: dark)",
    addEventListener: (_type: "change", listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: "change", listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => media as unknown as MediaQueryList),
  );

  return (theme) => {
    dark = theme === "dark";
    for (const listener of listeners) listener();
  };
}

/** Makes localStorage throw, like Safari with storage blocked. Undo with `vi.restoreAllMocks()`. */
export function blockStorage(): void {
  const denied = () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(denied);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(denied);
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(denied);
}
