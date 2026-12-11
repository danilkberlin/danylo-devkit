import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setTheme, THEME_STORAGE_KEY } from "@/lib/theme";
import { render } from "@/test/render";
import { mockSystemTheme } from "@/test/system-theme";

import { ThemeToggle } from "./theme-toggle";
import { ThemeWatcher } from "./theme-watcher";

const button = (name: string) => screen.getByRole("button", { name });
const isDark = () => document.documentElement.classList.contains("dark");

beforeEach(() => {
  mockSystemTheme("light");
  setTheme("system");
  document.documentElement.className = "";
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ThemeToggle", () => {
  it("offers light, dark and system, with system selected by default", () => {
    render(<ThemeToggle />);

    expect(screen.getByRole("group", { name: "Theme" })).toBeInTheDocument();
    expect(button("Light theme")).toHaveAttribute("aria-pressed", "false");
    expect(button("Dark theme")).toHaveAttribute("aria-pressed", "false");
    expect(button("System theme")).toHaveAttribute("aria-pressed", "true");
  });

  it("shows the saved theme", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    render(<ThemeToggle />);

    expect(button("Light theme")).toHaveAttribute("aria-pressed", "true");
  });

  it("applies and saves the chosen theme", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(button("Dark theme"));

    expect(button("Dark theme")).toHaveAttribute("aria-pressed", "true");
    expect(button("System theme")).toHaveAttribute("aria-pressed", "false");
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("is keyboard operable", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.tab();
    expect(button("Light theme")).toHaveFocus();
    await user.tab();
    await user.keyboard("{Enter}");

    expect(button("Dark theme")).toHaveAttribute("aria-pressed", "true");
  });

  it("updates when the theme changes in another tab", () => {
    render(
      <>
        <ThemeWatcher />
        <ThemeToggle />
      </>,
    );

    act(() => {
      localStorage.setItem(THEME_STORAGE_KEY, "dark");
      window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY }));
    });

    expect(button("Dark theme")).toHaveAttribute("aria-pressed", "true");
    expect(isDark()).toBe(true);
  });
});
