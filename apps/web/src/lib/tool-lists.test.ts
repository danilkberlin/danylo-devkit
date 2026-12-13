import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  addRecent,
  createToolList,
  favorites,
  FAVORITES_STORAGE_KEY,
  recent,
  toggleFavorite,
} from "@/lib/tool-lists";
import { blockStorage } from "@/test/system-theme";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("favorites", () => {
  it("adds to the end and removes", () => {
    toggleFavorite("a");
    toggleFavorite("b");
    expect(favorites.get()).toEqual(["a", "b"]);

    toggleFavorite("a");
    expect(favorites.get()).toEqual(["b"]);
  });

  it("leaves nothing in storage when empty", () => {
    toggleFavorite("a");
    toggleFavorite("a");

    expect(window.localStorage).toHaveLength(0);
  });
});

describe("recent", () => {
  it("keeps the last five, without repeats, last used first", () => {
    for (const id of ["a", "b", "c", "d", "e", "b", "f"]) addRecent(id);

    expect(recent.get()).toEqual(["f", "b", "e", "d", "c"]);
  });
});

describe("createToolList", () => {
  it.each([
    ["broken JSON", "[", []],
    ["something else", '{"a":1}', []],
    ["other types and repeats", '["a",1,null,"a","b"]', ["a", "b"]],
  ])("survives %s in storage", (_name, stored, ids) => {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, stored);

    expect(favorites.get()).toEqual(ids);
  });

  it("returns the same array until the list changes", () => {
    toggleFavorite("a");

    expect(favorites.get()).toBe(favorites.get());
  });

  it("tells subscribers about changes here and in other tabs", () => {
    const list = createToolList("dk:test");
    const listener = vi.fn();
    const unsubscribe = list.subscribe(listener);

    list.set(["a"]);
    expect(listener).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new StorageEvent("storage", { key: "dk:test" }));
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(listener).toHaveBeenCalledTimes(3);
    window.dispatchEvent(new StorageEvent("storage", { key: "dk:other" }));
    expect(listener).toHaveBeenCalledTimes(3);

    unsubscribe();
    list.set([]);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("works for the page view when storage is blocked", () => {
    blockStorage();
    const list = createToolList("dk:test");

    expect(list.get()).toEqual([]);
    list.set(["a"]);
    expect(list.get()).toEqual(["a"]);
  });
});
