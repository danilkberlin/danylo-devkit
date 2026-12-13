import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { clearLocalData } from "@/lib/local-data";
import { favorites } from "@/lib/tool-lists";
import { blockStorage } from "@/test/system-theme";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

it("deletes only the site's data, tells the page, and can restore it", () => {
  window.localStorage.setItem("other", "1");
  window.localStorage.setItem("dk:theme", "dark");
  favorites.set(["a"]);
  const listener = vi.fn();
  const unsubscribe = favorites.subscribe(listener);

  const restore = clearLocalData();
  expect(Object.keys(window.localStorage)).toEqual(["other"]);
  expect(favorites.get()).toEqual([]);
  expect(listener).toHaveBeenCalledTimes(1);

  restore();
  expect(favorites.get()).toEqual(["a"]);
  expect(window.localStorage.getItem("dk:theme")).toBe("dark");
  expect(listener).toHaveBeenCalledTimes(2);
  unsubscribe();
});

it("does nothing when storage is blocked", () => {
  window.localStorage.setItem("dk:theme", "dark");
  blockStorage();

  expect(() => {
    clearLocalData();
  }).not.toThrow();
});
