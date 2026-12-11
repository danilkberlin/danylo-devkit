import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { render } from "@/test/render";

import ExampleTool from "./example-tool";

const count = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

describe("ExampleTool", () => {
  it("counts characters, words and lines, and resets", async () => {
    const user = userEvent.setup();
    render(<ExampleTool />);
    expect(screen.getByRole("status")).toHaveTextContent("Add text");

    await user.type(screen.getByRole("textbox", { name: "Text to count" }), "two words{Enter}👋");
    await user.click(screen.getByRole("button", { name: "Count" }));
    expect(count("Characters")).toBe("11");
    expect(count("Words")).toBe("3");
    expect(count("Lines")).toBe("2");
    expect(screen.getByRole("status")).toHaveTextContent(/Done in/);

    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.queryByText("Characters")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("");
  });
});
