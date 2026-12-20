import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { render } from "@/test/render";

import CurlConverter from "./curl-converter";

const editor = (name: string) => screen.getByRole("textbox", { name, hidden: true });
const code = () =>
  [...editor("Generated code").querySelectorAll(".cm-line")]
    .map((line) => line.textContent)
    .join("\n");

function paste(content: string) {
  fireEvent.paste(editor("curl command to convert"), { clipboardData: { getData: () => content } });
}

beforeEach(() => {
  render(<CurlConverter />);
});

afterEach(() => {
  localStorage.clear();
});

describe("CurlConverter", () => {
  it("writes fetch code while typing", () => {
    paste(`curl https://api.example.com/items -H 'accept: application/json'`);
    expect(code()).toContain(`const response = await fetch("https://api.example.com/items", {`);
    expect(code()).toContain(`"accept": "application/json",`);
  });

  it("switches the language and remembers it, but not the command", async () => {
    paste("curl -d a=1 https://api.example.com/secret");
    await userEvent.click(screen.getByRole("tab", { name: "Python requests" }));
    expect(code()).toContain("requests.post(");
    await userEvent.click(screen.getByRole("tab", { name: "Go" }));
    expect(code()).toContain("http.NewRequest(");
    const stored = Object.values(localStorage).join();
    expect(stored).toContain("go");
    expect(stored).not.toContain("secret");
  });

  it("shows warnings next to the code and jumps to them", async () => {
    paste("curl --max-time 5 https://api.example.com");
    const warnings = screen.getByRole("region", { name: "1 note about the conversion" });
    expect(warnings).toHaveTextContent("“--max-time” is not converted.");
    await userEvent.click(screen.getByRole("button", { name: "Line 1, column 6" }));
    expect(editor("curl command to convert")).toHaveFocus();
  });

  it("shows an error for a command that isn't curl", () => {
    paste("wget https://example.com");
    expect(screen.getByText("The command starts with “wget”, not with curl.")).toBeVisible();
    expect(code()).toBe("");
  });

  it("loads the sample", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Load sample" }));
    expect(code()).toContain("JSON.stringify(");
    expect(screen.getByRole("region", { name: "1 note about the conversion" })).toHaveTextContent(
      "--silent",
    );
  });
});
