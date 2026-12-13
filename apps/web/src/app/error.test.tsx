import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ErrorPage from "@/app/error";
import { render } from "@/test/render";

const route = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

const log = vi.spyOn(console, "error");

beforeEach(() => {
  log.mockImplementation(() => undefined);
});

afterEach(() => {
  log.mockReset();
});

describe("ErrorPage", () => {
  it("offers a reload and the bug form, without the text of the error", () => {
    const error = new Error("Unexpected token in my-secret");
    const { container } = render(<ErrorPage error={error} />);

    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload page" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Report bug" })).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("my-secret");
    expect(log).toHaveBeenCalledWith(error);
  });

  it.each([
    ["/tools/json-formatter", "JSON Formatter (json-formatter)"],
    ["/tools/secret", null],
    ["/about", null],
  ])("names the tool that crashed on %s", (pathname, tool) => {
    route.pathname = pathname;
    render(<ErrorPage error={new Error("Crash")} />);

    const href = screen.getByRole("link", { name: "Report bug" }).getAttribute("href") ?? "";
    expect(new URL(href).searchParams.get("tool")).toBe(tool);
  });
});
