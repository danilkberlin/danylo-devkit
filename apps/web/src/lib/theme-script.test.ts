import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { blockStorage, mockSystemTheme } from "@/test/system-theme";

import { applyTheme, getTheme, THEME_STORAGE_KEY } from "./theme";
import { THEME_SCRIPT_CSP_HASH, themeScript } from "./theme-script";

function runThemeScript() {
  // The script is a string by design (it is inlined into HTML); this runs it like the browser does.
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const run = new Function(themeScript) as () => void;
  run();
}

const isDark = () => document.documentElement.classList.contains("dark");

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("themeScript", () => {
  it("matches THEME_SCRIPT_CSP_HASH", () => {
    const hash = `sha256-${createHash("sha256").update(themeScript).digest("base64")}`;
    expect(hash, "update THEME_SCRIPT_CSP_HASH in theme-script.ts").toBe(THEME_SCRIPT_CSP_HASH);
  });

  // Every saved value × OS theme: the inline script and theme.ts must agree.
  it.each([
    [null, "light", false],
    [null, "dark", true],
    ["system", "light", false],
    ["system", "dark", true],
    ["light", "dark", false],
    ["dark", "light", true],
    ["blue", "dark", true],
    ["blue", "light", false],
  ] as const)("saved %s, OS %s → dark: %s", (saved, os, expected) => {
    mockSystemTheme(os);
    if (saved !== null) localStorage.setItem(THEME_STORAGE_KEY, saved);

    runThemeScript();
    expect(isDark()).toBe(expected);

    document.documentElement.className = "";
    applyTheme(getTheme());
    expect(isDark()).toBe(expected);
  });

  it("falls back to the OS theme when storage is blocked", () => {
    mockSystemTheme("dark");
    blockStorage();
    expect(runThemeScript).not.toThrow();
    expect(isDark()).toBe(true);
  });
});
