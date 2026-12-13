import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { render } from "@/test/render";

import JsonFormatter from "./json-formatter";

// Both panes are mounted; on small screens one of them is hidden.
const editor = (name: string) => screen.getByRole("textbox", { name, hidden: true });
const lines = (name: string) =>
  [...editor(name).querySelectorAll(".cm-line")].map((line) => line.textContent);
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

async function open(text: string) {
  await userEvent.upload(
    screen.getByTestId("file-input"),
    new File([text], "data.json", { type: "application/json" }),
  );
  await waitFor(() => {
    expect(editor("JSON input")).not.toHaveTextContent("Paste, type or drop");
  });
}

beforeEach(() => {
  render(<JsonFormatter />);
});

afterEach(() => {
  localStorage.clear();
});

describe("JsonFormatter", () => {
  it("formats and minifies", async () => {
    await open('{"b": 1.0, "a": []}');

    await press("Format");
    expect(lines("JSON output")).toEqual(["{", '  "b": 1.0,', '  "a": []', "}"]);
    expect(screen.getByRole("status")).toHaveTextContent(/Done in/);
    expect(screen.getByRole("tab", { name: "Output" })).toHaveAttribute("aria-selected", "true");

    await press("Minify");
    expect(lines("JSON output")).toEqual(['{"b":1.0,"a":[]}']);
  });

  it("applies changed settings to the output and saves them", async () => {
    await open('{"b":1,"a":2}');
    await press("Format");

    await userEvent.click(screen.getByRole("switch", { name: "Sort keys" }));
    expect(lines("JSON output")).toEqual(["{", '  "a": 2,', '  "b": 1', "}"]);

    await userEvent.click(screen.getByRole("combobox", { name: "Indentation" }));
    await userEvent.click(screen.getByRole("option", { name: "4 spaces" }));
    expect(lines("JSON output")).toEqual(["{", '    "a": 2,', '    "b": 1', "}"]);

    expect(Object.values(localStorage)).toEqual(['{"indent":4,"sortKeys":true,"view":"raw"}']);
  });

  it("doesn't save the input unless the user wants it", async () => {
    await open('{"secret":1}');
    await press("Format");
    await press("Minify");
    expect(JSON.stringify(localStorage)).not.toContain("secret");

    const remember = screen.getByRole("switch", { name: "Remember input" });
    await userEvent.click(remember);
    expect(Object.values(localStorage)).toContain('{"secret":1}');

    await userEvent.click(remember);
    expect(JSON.stringify(localStorage)).not.toContain("secret");
  });

  it("marks the exact position of an error, also with Windows line breaks", async () => {
    await open('{\r\n  "a": 1,\r\n  "b": 2,\r\n}');
    await press("Format");

    expect(screen.getByRole("status")).toHaveTextContent("Trailing comma after the last item.");
    const mark = editor("JSON input").querySelector(".cm-lintRange-error");
    expect(mark).toHaveTextContent(/^,$/);
    expect(mark?.closest(".cm-line")).toHaveTextContent('"b": 2,');
    expect(lines("JSON output")).toEqual([""]);
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();

    await press("Line 3, column 9");
    expect(editor("JSON input")).toHaveFocus();
  });

  it("formats in spite of duplicate keys, and warns", async () => {
    await open('{"a":1,"a":2}');
    await press("Format");

    expect(screen.getByRole("status")).toHaveTextContent('Duplicate key "a".');
    expect(editor("JSON input").querySelector(".cm-lintRange-warning")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy" })).toBeEnabled();
  });

  it("clears the output and the markers on reset", async () => {
    await press("Format");
    expect(screen.getByRole("status")).toHaveTextContent("There is no JSON to read.");
    await press("Load sample");
    await press("Format");
    await press("Reset");

    expect(lines("JSON output")).toEqual([""]);
    expect(screen.getByRole("status")).toHaveTextContent("Add JSON, then press Format or Minify");
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
  });
});
