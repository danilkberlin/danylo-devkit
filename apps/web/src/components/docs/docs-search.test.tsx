import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { render } from "@/test/render";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

async function renderSearch(response: Response) {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(response)),
  );
  const { DocsSearch } = await import("./docs-search");
  render(
    <DocsSearch aside={<p>Contents</p>}>
      <p>Page</p>
    </DocsSearch>,
  );
  return screen.getByRole("searchbox", { name: "Search the documentation" });
}

beforeEach(() => {
  vi.resetModules();
  push.mockClear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DocsSearch", () => {
  const entry = { href: "/docs/files#save", page: "Files", heading: "Save", text: "Download it." };

  it("shows results instead of the page, and Enter opens the first one", async () => {
    const input = await renderSearch(Response.json([entry]));

    await userEvent.type(input, "download");
    const link = await screen.findByRole("link", { name: /Files\s*Save\s*Download it\./ });
    expect(link).toHaveAttribute("href", "/docs/files#save");
    expect(screen.getByRole("status")).toHaveTextContent("1 result");
    expect(screen.queryByText("Page")).not.toBeInTheDocument();
    expect(screen.queryByText("Contents")).not.toBeInTheDocument();

    await userEvent.keyboard("{Enter}");
    expect(push).toHaveBeenCalledExactlyOnceWith("/docs/files#save");
    expect(screen.getByText("Page")).toBeInTheDocument();
  });

  it("says when nothing was found, and Enter does nothing", async () => {
    const input = await renderSearch(Response.json([entry]));

    await userEvent.type(input, "nonsense{Enter}");
    expect(await screen.findByText("Nothing found")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("says when the index can't be loaded", async () => {
    const input = await renderSearch(new Response(null, { status: 404 }));

    await userEvent.type(input, "save");
    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
  });
});
