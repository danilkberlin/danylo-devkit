import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ShortcutsDialog } from "@/components/tool/actions/shortcuts-dialog";
import { useRunShortcut } from "@/hooks/use-shortcut";
import { shortcutKeys } from "@/lib/shortcuts";
import { render } from "@/test/render";

function Tool({ onRun, onInputKey }: { onRun: () => void; onInputKey?: () => void }) {
  useRunShortcut(onRun, "Format");
  return <textarea aria-label="Input" onKeyDown={onInputKey} />;
}

describe("shortcuts", () => {
  it("runs on Ctrl+Enter and Cmd+Enter, also while typing, before the input sees it", () => {
    const onRun = vi.fn();
    const onInputKey = vi.fn();
    render(<Tool onRun={onRun} onInputKey={onInputKey} />);
    const input = screen.getByRole("textbox");

    fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
    fireEvent.keyDown(input, { key: "Enter", metaKey: true });
    expect(onRun).toHaveBeenCalledTimes(2);
    expect(onInputKey).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.keyDown(input, { key: "Enter", ctrlKey: true, repeat: true });
    expect(onRun).toHaveBeenCalledTimes(2);
  });

  it("lists active shortcuts when ? is pressed outside a text field", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <>
        <ShortcutsDialog />
        <Tool onRun={vi.fn()} />
      </>,
    );

    await user.type(screen.getByRole("textbox"), "?");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(document.body);
    await user.keyboard("?");
    const dialog = within(screen.getByRole("dialog", { name: "Keyboard shortcuts" }));
    expect(dialog.getByText("Format").nextElementSibling).toHaveTextContent("CtrlEnter");
    expect(dialog.getByText("Show keyboard shortcuts")).toBeInTheDocument();

    rerender(<ShortcutsDialog />);
    expect(dialog.queryByText("Format")).not.toBeInTheDocument();
  });

  it("opens from its button", async () => {
    const user = userEvent.setup();
    render(<ShortcutsDialog />);

    await user.click(screen.getByRole("button", { name: "Keyboard shortcuts" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("names the modifier key for the platform", () => {
    const run = { key: "Enter", mod: true, description: "" };

    expect(shortcutKeys(run, true)).toEqual(["⌘", "Enter"]);
    expect(shortcutKeys(run, false)).toEqual(["Ctrl", "Enter"]);
    expect(shortcutKeys({ ...run, key: "k" }, false)).toEqual(["Ctrl", "K"]);
  });
});
