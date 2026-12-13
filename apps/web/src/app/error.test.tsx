import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ErrorPage from "@/app/error";
import { siteConfig } from "@/site.config";
import { render } from "@/test/render";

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
    expect(screen.getByRole("link", { name: "Report bug" })).toHaveAttribute(
      "href",
      siteConfig.reportBugUrl,
    );
    expect(container.innerHTML).not.toContain("my-secret");
    expect(log).toHaveBeenCalledWith(error);
  });
});
