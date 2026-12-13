import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HomeSearch } from "@/components/home/home-search";
import { render } from "@/test/render";
import { makeTool } from "@/test/tool";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const tools = [
  makeTool("jwt", { name: "JWT Debugger", description: "Shows JSON." }),
  makeTool("json", { name: "JSON Formatter" }),
];

beforeEach(() => {
  push.mockClear();
  render(
    <HomeSearch tools={tools} intro={null} shortcuts={null}>
      Rest of the page
    </HomeSearch>,
  );
});

describe("HomeSearch", () => {
  it("shows results instead of the page while there is a query", async () => {
    const box = screen.getByRole("searchbox", { name: "Search tools" });
    expect(screen.getByText("Rest of the page")).toBeInTheDocument();

    await userEvent.type(box, "json");
    const results = within(screen.getByRole("region", { name: "Search results" }));
    expect(results.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "JSON Formatter",
      "JWT Debugger",
    ]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "2 tools. Press Enter to open JSON Formatter.",
    );
    expect(screen.queryByText("Rest of the page")).not.toBeInTheDocument();

    await userEvent.clear(box);
    expect(screen.getByText("Rest of the page")).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("opens the best match with Enter", async () => {
    await userEvent.type(screen.getByRole("searchbox"), "json{Enter}");

    expect(push).toHaveBeenCalledExactlyOnceWith("/tools/json");
  });

  it("does nothing on Enter without a match, and offers to request a tool", async () => {
    await userEvent.type(screen.getByRole("searchbox"), "{Enter}kubernetes{Enter}");

    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Request a tool" })).toBeInTheDocument();
  });
});
