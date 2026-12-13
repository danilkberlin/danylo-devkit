import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ToolPage } from "@/components/tool/tool-page";
import { siteConfig } from "@/site.config";
import { render } from "@/test/render";
import { makeTool } from "@/test/tool";

const tool = makeTool("json-formatter", { name: "JSON Formatter" });

describe("ToolPage", () => {
  it("shows the manifest's details, the tool and its docs", () => {
    render(
      <ToolPage tool={tool} related={[]} documentation="How to use">
        Workspace
      </ToolPage>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "JSON Formatter" })).toBeInTheDocument();
    expect(screen.getByText(tool.description)).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();
    expect(screen.getByText("Runs in your browser")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "JSON Formatter" })).toHaveTextContent("Workspace");
    expect(screen.getByRole("region", { name: "Documentation" })).toHaveTextContent("How to use");
  });

  it("doesn't claim to run in the browser for server tools", () => {
    render(
      <ToolPage tool={{ ...tool, runsOn: "server", status: "stable" }} related={[]}>
        Workspace
      </ToolPage>,
    );

    expect(screen.queryByText("Runs in your browser")).not.toBeInTheDocument();
    expect(screen.queryByText("Beta")).not.toBeInTheDocument();
  });

  it("links related tools, and hides the section without any", () => {
    const related = makeTool("json-diff", { name: "JSON Diff" });
    const { rerender } = render(
      <ToolPage tool={tool} related={[related]}>
        Workspace
      </ToolPage>,
    );
    const section = screen.getByRole("region", { name: "Related tools" });
    expect(within(section).getByRole("link", { name: "JSON Diff" })).toHaveAttribute(
      "href",
      "/tools/json-diff",
    );

    rerender(
      <ToolPage tool={tool} related={[]}>
        Workspace
      </ToolPage>,
    );
    expect(screen.queryByRole("region", { name: "Related tools" })).not.toBeInTheDocument();
  });

  it("links to issue forms that name the tool", () => {
    render(
      <ToolPage tool={tool} related={[]}>
        Workspace
      </ToolPage>,
    );

    for (const [name, form] of [
      ["Report bug", siteConfig.reportBugUrl],
      ["Request feature", siteConfig.requestFeatureUrl],
    ] as const) {
      const href = screen.getByRole("link", { name }).getAttribute("href") ?? "";
      expect(href.startsWith(form)).toBe(true);
      expect(new URL(href).searchParams.get("tool")).toBe("JSON Formatter (json-formatter)");
    }
  });
});
