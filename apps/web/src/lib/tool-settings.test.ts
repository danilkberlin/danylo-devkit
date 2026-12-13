import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearLocalData } from "@/lib/local-data";
import { createToolSettings } from "@/lib/tool-settings";
import { blockStorage } from "@/test/system-theme";

const KEY = "dk:settings:demo";
const DEFAULTS = { size: 2, sorted: false };
const create = () =>
  createToolSettings("demo", DEFAULTS, {
    size: (value) => value === 2 || value === 4,
    sorted: (value) => typeof value === "boolean",
  });

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createToolSettings", () => {
  it("restores what was saved", () => {
    expect(create().get()).toBe(DEFAULTS);
    create().set({ size: 4 });
    create().set({ sorted: true });

    expect(create().get()).toEqual({ size: 4, sorted: true });
    expect(localStorage.getItem(KEY)).toBe('{"size":4,"sorted":true}');
  });

  it.each(["{", "null", "[]", '"text"', '{"size":3,"sorted":"yes"}'])(
    "ignores the broken value %s",
    (stored) => {
      localStorage.setItem(KEY, stored);
      expect(create().get()).toEqual(DEFAULTS);
    },
  );

  it("keeps valid values next to broken and unknown ones", () => {
    localStorage.setItem(KEY, '{"size":4,"sorted":1,"input":"secret"}');
    expect(create().get()).toEqual({ size: 4, sorted: false });
  });

  it("returns the same object until something changes", () => {
    const settings = create();
    settings.set({ size: 4 });
    expect(settings.get()).toBe(settings.get());
  });

  it("goes back to the defaults when local data is cleared", () => {
    const settings = create();
    settings.set({ size: 4 });
    const listener = vi.fn();
    const unsubscribe = settings.subscribe(listener);

    clearLocalData();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(settings.get()).toEqual(DEFAULTS);

    unsubscribe();
    settings.set({ size: 4 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("keeps settings for this page view when storage is blocked", () => {
    blockStorage();
    const settings = create();
    settings.set({ size: 4 });
    expect(settings.get()).toEqual({ size: 4, sorted: false });
  });
});
