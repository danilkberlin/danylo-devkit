import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearLocalData } from "@/lib/local-data";
import {
  forgetInput,
  getSavedInput,
  MAX_SAVED_INPUT,
  rememberInput,
  updateSavedInput,
} from "@/lib/tool-input";
import { blockStorage } from "@/test/system-theme";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("saved input", () => {
  it("isn't saved unless it was turned on", () => {
    updateSavedInput("demo", "secret");
    expect(localStorage).toHaveLength(0);
  });

  it("is kept per tool while it is on, and deleted when turned off", () => {
    expect(rememberInput("demo", "a")).toBe(true);
    updateSavedInput("demo", "ab");
    updateSavedInput("other", "secret");
    expect(getSavedInput("demo")).toBe("ab");
    expect(getSavedInput("other")).toBeNull();

    forgetInput("demo");
    updateSavedInput("demo", "abc");
    expect(localStorage).toHaveLength(0);
  });

  it("is off after clearing local data", () => {
    rememberInput("demo", "a");
    clearLocalData();
    updateSavedInput("demo", "ab");
    expect(localStorage).toHaveLength(0);
  });

  it("drops an input that is too long instead of keeping the one before it", () => {
    rememberInput("demo", "old");
    updateSavedInput("demo", "x".repeat(MAX_SAVED_INPUT + 1));
    expect(getSavedInput("demo")).toBe("");
  });

  it("can't be turned on when storage is blocked", () => {
    blockStorage();
    expect(rememberInput("demo", "a")).toBe(false);
    expect(() => {
      updateSavedInput("demo", "b");
      forgetInput("demo");
    }).not.toThrow();
  });
});
