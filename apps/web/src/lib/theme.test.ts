import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { blockStorage, mockSystemTheme } from "@/test/system-theme";

import {
  getTheme,
  isTheme,
  resolveTheme,
  setTheme,
  subscribeToTheme,
  THEME_STORAGE_KEY,
  watchTheme,
} from "./theme";

const isDark = () => document.documentElement.classList.contains("dark");

let setSystemTheme: ReturnType<typeof mockSystemTheme>;

beforeEach(() => {
  setSystemTheme = mockSystemTheme("light");
  setTheme("system");
  localStorage.clear();
  document.documentElement.className = "";
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("isTheme", () => {
  it("accepts only light, dark and system", () => {
    expect(["light", "dark", "system"].every(isTheme)).toBe(true);
    expect([null, undefined, "", "Dark", "blue", 1].some(isTheme)).toBe(false);
  });
});

describe("getTheme", () => {
  it("defaults to system", () => {
    expect(getTheme()).toBe("system");
  });

  it("returns the saved theme", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    expect(getTheme()).toBe("dark");
  });

  it("ignores invalid saved values", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "blue");
    expect(getTheme()).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("follows the OS for system", () => {
    expect(resolveTheme("system")).toBe("light");
    setSystemTheme("dark");
    expect(resolveTheme("system")).toBe("dark");
  });

  it("ignores the OS for an explicit theme", () => {
    setSystemTheme("dark");
    expect(resolveTheme("light")).toBe("light");
  });
});

describe("setTheme", () => {
  it("saves and applies an explicit theme", () => {
    setTheme("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(isDark()).toBe(true);

    setTheme("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(isDark()).toBe(false);
  });

  it("removes the saved value for system and follows the OS", () => {
    setSystemTheme("dark");
    setTheme("light");
    setTheme("system");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(isDark()).toBe(true);
  });

  it("notifies subscribers until they unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToTheme(listener);
    setTheme("dark");
    unsubscribe();
    setTheme("light");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("still applies the theme for the page view when storage is blocked", () => {
    blockStorage();
    setTheme("dark");
    expect(isDark()).toBe(true);
    expect(getTheme()).toBe("dark");
  });
});

describe("watchTheme", () => {
  it("follows OS changes while on system", () => {
    const stop = watchTheme();
    setSystemTheme("dark");
    expect(isDark()).toBe(true);
    setSystemTheme("light");
    expect(isDark()).toBe(false);
    stop();
  });

  it("ignores OS changes for an explicit theme", () => {
    const stop = watchTheme();
    setTheme("light");
    setSystemTheme("dark");
    expect(isDark()).toBe(false);
    stop();
  });

  it("applies changes made in other tabs", () => {
    const stop = watchTheme();
    const listener = vi.fn();
    const unsubscribe = subscribeToTheme(listener);

    // Another tab saved "dark": the browser updates storage, then fires `storage` here.
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY }));
    expect(isDark()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    // Another tab cleared all storage (key is null): back to system (light OS).
    localStorage.clear();
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(isDark()).toBe(false);

    window.dispatchEvent(new StorageEvent("storage", { key: "dk:other" }));
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    stop();
  });

  it("stops listening after cleanup", () => {
    watchTheme()();
    setSystemTheme("dark");
    expect(isDark()).toBe(false);
  });
});
