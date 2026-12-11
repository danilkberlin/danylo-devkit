import { afterEach, describe, expect, it, vi } from "vitest";

import { blockStorage } from "@/test/system-theme";

import { DEFAULTS, loadSettings, saveSettings, STORAGE_KEY } from "./settings";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("JSON Formatter settings", () => {
  it("loads what was saved", () => {
    expect(loadSettings()).toEqual(DEFAULTS);
    saveSettings({ indent: "tab", sortKeys: true });
    expect(loadSettings()).toEqual({ indent: "tab", sortKeys: true });
  });

  it.each(["{", "null", "[]", '"text"', '{"indent":3,"sortKeys":"yes"}'])(
    "ignores the broken value %s",
    (stored) => {
      localStorage.setItem(STORAGE_KEY, stored);
      expect(loadSettings()).toEqual(DEFAULTS);
    },
  );

  it("keeps valid values next to broken ones", () => {
    localStorage.setItem(STORAGE_KEY, '{"indent":4,"sortKeys":1}');
    expect(loadSettings()).toEqual({ indent: 4, sortKeys: false });
  });

  it("works when storage is blocked", () => {
    blockStorage();
    saveSettings({ indent: 4, sortKeys: true });
    expect(loadSettings()).toEqual(DEFAULTS);
  });
});
