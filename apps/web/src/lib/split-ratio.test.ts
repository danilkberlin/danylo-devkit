import { afterEach, describe, expect, it, vi } from "vitest";

import { blockStorage } from "@/test/system-theme";

import {
  clampRatio,
  getRatio,
  setRatio,
  SPLIT_STORAGE_PREFIX,
  subscribeToRatio,
} from "./split-ratio";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("split ratio storage", () => {
  it("keeps a separate position per tool", () => {
    setRatio("json-formatter", 30);
    setRatio("json-diff", 65);

    expect(getRatio("json-formatter")).toBe(30);
    expect(getRatio("json-diff")).toBe(65);
    expect(getRatio("uuid")).toBe(50);
  });

  it("stores nothing for the default position", () => {
    setRatio("tool", 30);
    setRatio("tool", 50);

    expect(localStorage.getItem(`${SPLIT_STORAGE_PREFIX}tool`)).toBeNull();
  });

  it("limits positions and ignores broken stored values", () => {
    expect(clampRatio(1)).toBe(20);
    expect(clampRatio(99)).toBe(80);
    localStorage.setItem(`${SPLIT_STORAGE_PREFIX}tool`, "999");
    expect(getRatio("tool")).toBe(80);
    localStorage.setItem(`${SPLIT_STORAGE_PREFIX}tool`, "wide");
    expect(getRatio("tool")).toBe(50);
  });

  it("works for the page view when storage is blocked", () => {
    blockStorage();
    setRatio("blocked", 40);

    expect(getRatio("blocked")).toBe(40);
  });

  it("notifies subscribers until they unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToRatio(listener);
    setRatio("tool", 30);
    unsubscribe();
    setRatio("tool", 40);

    expect(listener).toHaveBeenCalledOnce();
  });
});
