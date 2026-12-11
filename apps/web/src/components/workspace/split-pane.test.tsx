import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SplitPane } from "@/components/workspace/split-pane";
import { SPLIT_STORAGE_PREFIX } from "@/lib/split-ratio";
import { render } from "@/test/render";

const saved = () => localStorage.getItem(`${SPLIT_STORAGE_PREFIX}demo`);

function renderPane(orientation?: "horizontal" | "vertical") {
  render(
    <SplitPane
      id="demo"
      orientation={orientation}
      first={{ label: "Input", content: <textarea aria-label="Source" /> }}
      second={{ label: "Output", content: "Result" }}
    />,
  );
  return screen.getByRole("separator", { name: "Resize Input and Output" });
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("SplitPane", () => {
  it("exposes the splitter position to assistive technology", () => {
    const splitter = renderPane();

    expect(splitter).toHaveAttribute("aria-orientation", "vertical");
    expect(splitter).toHaveAttribute("aria-valuenow", "50");
    expect(splitter).toHaveAttribute("aria-valuemin", "20");
    expect(splitter).toHaveAttribute("aria-valuemax", "80");
    expect(document.getElementById(splitter.getAttribute("aria-controls") ?? "")).toContainElement(
      screen.getByRole("textbox", { name: "Source" }),
    );
  });

  it("links each tab to its pane", () => {
    renderPane();

    for (const tab of screen.getAllByRole("tab")) {
      expect(document.getElementById(tab.getAttribute("aria-controls") ?? "")).toHaveAttribute(
        "role",
        "tabpanel",
      );
    }
  });

  it("lets the parent choose the pane for small screens", async () => {
    const user = userEvent.setup();
    const onActiveChange = vi.fn();
    render(
      <SplitPane
        id="demo"
        active="second"
        onActiveChange={onActiveChange}
        first={{ label: "Input", content: "Source" }}
        second={{ label: "Output", content: "Result" }}
      />,
    );
    expect(screen.getByRole("tab", { name: "Output" })).toHaveAttribute("aria-selected", "true");

    await user.click(screen.getByRole("tab", { name: "Input" }));
    expect(onActiveChange).toHaveBeenCalledWith("first");
  });

  it("resizes with the keyboard and saves the position", async () => {
    const user = userEvent.setup();
    const splitter = renderPane();
    splitter.focus();

    await user.keyboard("{ArrowRight}");
    expect(splitter).toHaveAttribute("aria-valuenow", "55");
    expect(saved()).toBe("55");
    await user.keyboard("{Home}{ArrowLeft}");
    expect(splitter).toHaveAttribute("aria-valuenow", "20");
    await user.keyboard("{End}");
    expect(splitter).toHaveAttribute("aria-valuenow", "80");
  });

  it("uses the up and down arrows when vertical", async () => {
    const user = userEvent.setup();
    const splitter = renderPane("vertical");
    splitter.focus();

    await user.keyboard("{ArrowRight}");
    expect(splitter).toHaveAttribute("aria-valuenow", "50");
    await user.keyboard("{ArrowUp}");
    expect(splitter).toHaveAttribute("aria-valuenow", "45");
  });

  it("follows the pointer, saves on release and resets on double click", () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 1000, 500),
    );
    const splitter = renderPane();

    fireEvent.pointerDown(splitter, { button: 0, clientX: 500 });
    fireEvent.pointerMove(splitter, { clientX: 300 });
    expect(splitter).toHaveAttribute("aria-valuenow", "30");
    expect(saved()).toBeNull();
    fireEvent.pointerUp(splitter);
    expect(saved()).toBe("30");

    fireEvent.pointerMove(splitter, { clientX: 700 });
    expect(splitter).toHaveAttribute("aria-valuenow", "30");

    fireEvent.doubleClick(splitter);
    expect(splitter).toHaveAttribute("aria-valuenow", "50");
  });

  it("restores the saved position", () => {
    localStorage.setItem(`${SPLIT_STORAGE_PREFIX}demo`, "35");

    expect(renderPane()).toHaveAttribute("aria-valuenow", "35");
  });

  it("keeps pane content when switching tabs", async () => {
    const user = userEvent.setup();
    renderPane();
    await user.type(screen.getByRole("textbox", { name: "Source" }), "abc");

    await user.click(screen.getByRole("tab", { name: "Output" }));
    await user.click(screen.getByRole("tab", { name: "Input" }));

    expect(screen.getByRole("textbox", { name: "Source" })).toHaveValue("abc");
  });
});
