import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CommandPalette } from "@/components/palette/command-palette";
import { Toaster } from "@/components/ui/sonner";
import { useCommand } from "@/hooks/use-command";
import { favorites, recent } from "@/lib/tool-lists";
import { render } from "@/test/render";
import { mockSystemTheme } from "@/test/system-theme";
import { makeTool } from "@/test/tool";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const tools = ["diff", "formatter", "jwt"].map((id) => makeTool(id));
const docs = [{ title: "Working with files", href: "/docs/guides/files" }];

function ToolCommand({ onRun }: { onRun: () => void }) {
  useCommand({ id: "tool.minify", label: "Minify JSON", keywords: ["compress"], run: onRun });
  return <textarea aria-label="Input" />;
}

async function open() {
  await userEvent.keyboard("{Control>}k{/Control}");
  return within(await screen.findByRole("dialog", { name: "Command palette" }));
}

beforeEach(() => {
  // cmdk needs it, jsdom has none.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
  // The index of the docs.
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        Response.json([
          { href: "/docs/guides/files", page: "Working with files", text: "Open files." },
          {
            href: "/docs/guides/files#save",
            page: "Working with files",
            heading: "Save a result",
            text: "Download it.",
          },
        ]),
      ),
    ),
  );
  mockSystemTheme("light");
  window.localStorage.clear();
  push.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CommandPalette", () => {
  it("opens and closes with Ctrl+K, and gives the focus back", async () => {
    render(
      <>
        <CommandPalette tools={tools} docs={docs} />
        <ToolCommand onRun={vi.fn()} />
      </>,
    );
    const input = screen.getByRole("textbox", { name: "Input" });
    await userEvent.click(input);

    await open();
    await userEvent.keyboard("{Control>}k{/Control}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(input).toHaveFocus();

    await open();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(input).toHaveFocus();
  });

  it("lists every tool once, favorites and recent ones first", async () => {
    favorites.set(["jwt"]);
    recent.set(["jwt", "formatter"]);
    render(<CommandPalette tools={tools} docs={docs} />);

    const palette = await open();
    const names = (group: string) =>
      within(palette.getByRole("group", { name: group }))
        .getAllByRole("option")
        .map((option) => option.textContent);

    expect(names("Favorites")).toEqual(["jwt"]);
    expect(names("Recently used")).toEqual(["formatter"]);
    expect(names("Tools")).toEqual(["diff"]);
    expect(palette.getAllByRole("option")[0]).toHaveTextContent("jwt");
  });

  it("opens tools and docs pages with the keyboard", async () => {
    render(<CommandPalette tools={tools} docs={docs} />);

    await open();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(push).toHaveBeenLastCalledWith("/tools/formatter");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await open();
    await userEvent.keyboard("files{Enter}");
    expect(push).toHaveBeenLastCalledWith("/docs/guides/files");
  });

  it("finds sections of the docs, and lists pages only once", async () => {
    render(<CommandPalette tools={tools} docs={docs} />);
    const palette = await open();

    await userEvent.keyboard("working files");
    const sections = await palette.findByRole("group", { name: "In the documentation" });
    expect(palette.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Working with files",
      "Working with files › Save a result",
    ]);

    await userEvent.click(within(sections).getByRole("option"));
    expect(push).toHaveBeenLastCalledWith("/docs/guides/files#save");
  });

  it("runs actions that tools add, and only while they are there", async () => {
    const onRun = vi.fn();
    const { rerender } = render(
      <>
        <CommandPalette tools={tools} docs={docs} />
        <ToolCommand onRun={onRun} />
      </>,
    );

    await open();
    await userEvent.keyboard("compress{Enter}");
    expect(onRun).toHaveBeenCalledOnce();

    rerender(<CommandPalette tools={tools} docs={docs} />);
    const palette = await open();
    expect(palette.queryByText("Minify JSON")).not.toBeInTheDocument();
    await userEvent.keyboard("compress");
    expect(palette.getByText("Nothing found")).toBeInTheDocument();
  });

  it("selects the best match, whichever group it is in", async () => {
    const minifier = makeTool("formatter", { name: "JSON Formatter", tags: ["minify"] });
    render(
      <>
        <CommandPalette tools={[minifier]} docs={docs} />
        <ToolCommand onRun={vi.fn()} />
      </>,
    );
    const palette = await open();

    await userEvent.keyboard("minify json");
    expect(palette.getByRole("option", { selected: true })).toHaveTextContent("Minify JSON");
    await userEvent.keyboard("{Control>}a{/Control}formatter");
    expect(palette.getByRole("option", { selected: true })).toHaveTextContent("JSON Formatter");
  });

  it("switches the theme", async () => {
    render(<CommandPalette tools={tools} docs={docs} />);

    await open();
    await userEvent.keyboard("toggle{Enter}");

    expect(document.documentElement).toHaveClass("dark");
  });

  it("clears local data, with a way back", async () => {
    render(
      <>
        <CommandPalette tools={tools} docs={docs} />
        <Toaster />
      </>,
    );
    act(() => {
      favorites.set(["jwt"]);
    });

    await open();
    await userEvent.keyboard("clear{Enter}");
    expect(favorites.get()).toEqual([]);

    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
    expect(favorites.get()).toEqual(["jwt"]);
  });
});
