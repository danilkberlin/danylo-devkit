import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Catalog } from "@/components/catalog/catalog";
import { siteConfig } from "@/site.config";
import { render } from "@/test/render";
import { makeTool } from "@/test/tool";

const url = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/tools",
  useSearchParams: () => new URLSearchParams(url.search),
}));

const tools = [
  makeTool("diff", { name: "JSON Diff", popularity: 1, addedAt: "2026-01-01" }),
  makeTool("jwt", { name: "JWT Debugger", category: "security", addedAt: "2026-02-01" }),
];

const shown = () =>
  within(screen.getByRole("list"))
    .getAllByRole("link")
    .map((link) => link.textContent);

beforeEach(() => {
  url.search = "";
  window.history.replaceState(null, "", "/tools");
});

describe("Catalog", () => {
  it("shows a card with the details of every tool", () => {
    render(<Catalog tools={tools} />);

    const card = within(screen.getAllByRole("listitem")[1] as HTMLElement);
    expect(card.getByRole("link", { name: "JWT Debugger" })).toHaveAttribute("href", "/tools/jwt");
    for (const text of ["Description of jwt.", "Security", "Beta", "test", "Open tool"]) {
      expect(card.getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByRole("status")).toHaveTextContent("2 tools");
  });

  it("starts with the filters from the URL", () => {
    url.search = "q=json&category=json&sort=recent";
    render(<Catalog tools={tools} />);

    expect(screen.getByRole("searchbox")).toHaveValue("json");
    expect(screen.getByRole("combobox", { name: "Category" })).toHaveTextContent("JSON");
    expect(screen.getByRole("combobox", { name: "Sort by" })).toHaveTextContent("Recently added");
    expect(shown()).toEqual(["JSON Diff"]);
  });

  it("filters while typing and writes the URL once typing stops", async () => {
    const replaceState = vi.spyOn(window.history, "replaceState");
    render(<Catalog tools={tools} />);

    await userEvent.type(screen.getByRole("searchbox"), "jwt");
    expect(shown()).toEqual(["JWT Debugger"]);

    await vi.waitFor(() => {
      expect(window.location.search).toBe("?q=jwt");
    });
    expect(replaceState).toHaveBeenCalledOnce();
  });

  it("writes the URL at once when the search box loses focus", async () => {
    render(<Catalog tools={tools} />);

    await userEvent.type(screen.getByRole("searchbox"), "jwt");
    await userEvent.tab();

    expect(window.location.search).toBe("?q=jwt");
  });

  it("follows the URL when a link changes it", () => {
    url.search = "q=jwt";
    const { rerender } = render(<Catalog tools={tools} />);

    url.search = "";
    rerender(<Catalog tools={tools} />);

    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(shown()).toEqual(["JSON Diff", "JWT Debugger"]);
  });

  it("offers to clear the filters or request a tool when nothing matches", async () => {
    url.search = "category=webhooks&sort=recent";
    render(<Catalog tools={tools} />);

    expect(screen.getByRole("combobox", { name: "Category" })).toHaveTextContent("Webhooks");
    expect(screen.getByRole("link", { name: "Request a tool" })).toHaveAttribute(
      "href",
      siteConfig.requestToolUrl,
    );
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(shown()).toEqual(["JWT Debugger", "JSON Diff"]);
    expect(window.location.search).toBe("?sort=recent");
  });
});
