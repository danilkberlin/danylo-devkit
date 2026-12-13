import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ToolSuggestions } from "@/components/errors/tool-suggestions";
import { tools } from "@/registry/tools";
import { render } from "@/test/render";

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("ToolSuggestions", () => {
  it("suggests tools for words in the address", () => {
    window.history.replaceState(null, "", "/tools/json-format");
    render(<ToolSuggestions tools={tools} />);

    expect(screen.getByRole("region", { name: "Did you mean one of these?" })).toBeInTheDocument();
    expect(screen.getAllByRole("link")[0]).toHaveTextContent("JSON Formatter");
  });

  it("shows nothing when no tool fits", () => {
    window.history.replaceState(null, "", "/zzzzzz");
    render(<ToolSuggestions tools={tools} />);

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
