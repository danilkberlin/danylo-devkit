import { act, cleanup, screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/ui/sonner";
import { setTheme } from "@/lib/theme";
import { render } from "@/test/render";
import { mockSystemTheme } from "@/test/system-theme";

beforeEach(() => {
  mockSystemTheme("light");
});

afterEach(() => {
  // Unmount while matchMedia is still stubbed: the toaster reads it.
  cleanup();
  toast.dismiss();
  setTheme("system");
  vi.unstubAllGlobals();
});

describe("Toaster", () => {
  it("shows toasts in the chosen theme", async () => {
    setTheme("dark");
    render(<Toaster />);

    act(() => {
      toast.success("Copied");
    });

    const message = await screen.findByText("Copied");
    expect(message.closest("[data-sonner-toaster]")).toHaveAttribute("data-sonner-theme", "dark");
  });
});
