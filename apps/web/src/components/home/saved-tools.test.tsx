import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { SavedTools } from "@/components/home/saved-tools";
import { RecordVisit } from "@/components/tool/record-visit";
import { favorites, recent } from "@/lib/tool-lists";
import { render } from "@/test/render";
import { makeTool } from "@/test/tool";

const tools = [makeTool("diff", { name: "JSON Diff" }), makeTool("jwt", { name: "JWT Debugger" })];

beforeEach(() => {
  window.localStorage.clear();
});

describe("SavedTools", () => {
  it("shows nothing without saved tools or when they no longer exist", () => {
    favorites.set(["gone"]);
    render(<SavedTools tools={tools} />);

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("shows favorites until their star is switched off", async () => {
    favorites.set(["jwt"]);
    render(<SavedTools tools={tools} />);
    const section = within(screen.getByRole("region", { name: "Favorites" }));
    expect(section.getByRole("link", { name: "JWT Debugger" })).toBeInTheDocument();

    const star = section.getByRole("button", { name: "Favorite JWT Debugger" });
    expect(star).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(star);

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(favorites.get()).toEqual([]);
  });

  it("shows visited tools, the last one first", () => {
    render(<RecordVisit toolId="diff" />);
    render(<RecordVisit toolId="jwt" />);
    render(<SavedTools tools={tools} />);

    const section = within(screen.getByRole("region", { name: "Recently used" }));
    expect(section.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "JWT Debugger",
      "JSON Diff",
    ]);
    expect(recent.get()).toEqual(["jwt", "diff"]);
  });
});
