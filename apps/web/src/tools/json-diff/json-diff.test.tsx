import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { render } from "@/test/render";

import JsonDiff from "./json-diff";

// Both panes are mounted; on small screens one of them is hidden.
const editor = (name: string) => screen.getByRole("textbox", { name, hidden: true });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const marked = (name: string, color: string) =>
  [...editor(name).querySelectorAll(`.bg-${color}\\/15`)].map((node) => node.textContent);
const framed = (name: string) => editor(name).querySelector(".cm-revealed")?.textContent;
const changes = () =>
  screen.queryAllByRole("option").map((row) => row.textContent.replaceAll(/\s+/g, " "));

async function open(left: string, right: string) {
  for (const [index, text] of [left, right].entries()) {
    const input = screen.getAllByTestId("file-input")[index];
    if (!input) throw new Error("no file input");
    await userEvent.upload(input, new File([text], "a.json", { type: "application/json" }));
  }
  await waitFor(() => {
    expect(editor("Changed JSON")).not.toHaveTextContent("Paste, type or drop");
  });
}

beforeEach(() => {
  render(<JsonDiff />);
});

afterEach(() => {
  localStorage.clear();
});

describe("JsonDiff", () => {
  it("lists, counts and marks the changes", async () => {
    await open('{"a": 1, "b": 2, "c": 3}', '{"b": "2", "c": 4, "d": 5}');
    await press("Compare");

    expect(changes()).toEqual([
      "Removed$.a−Before:1",
      'Type changed$.b−Before:2+After:"2"',
      "Changed$.c−Before:3+After:4",
      "Added$.d+After:5",
    ]);
    const counts = within(screen.getByRole("list", { name: "Number of changes" }));
    expect(counts.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "1 added",
      "1 removed",
      "1 changed",
      "1 type changed",
    ]);
    expect(marked("Original JSON", "destructive").join("")).toBe('"a": 1');
    expect(marked("Changed JSON", "success").join("")).toBe('"d": 5');
    expect(marked("Changed JSON", "warning")).toEqual(['"2"', "4"]);
  });

  it("shows the selected change in both documents", async () => {
    await open('[\n1,\n2,\n{"a": 1}\n]', '[\n1,\n{"a": 2}\n]');
    await press("Compare");
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    await press("Next");
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
    expect(framed("Original JSON")).toBe("2");
    // The line where the value is missing.
    expect(framed("Changed JSON")).toBe("1,");

    await userEvent.click(screen.getByRole("option", { name: /Changed/ }));
    expect(framed("Original JSON")).toBe("1");
    expect(framed("Changed JSON")).toBe("2");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();

    screen.getByRole("listbox", { name: "Changes" }).focus();
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent("Removed");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent("Changed");
  });

  it("compares again when the options change, and saves only the array options", async () => {
    await open('[{"id":1,"at":1},{"id":2}]', '[{"id":2},{"id":1,"at":2}]');
    await press("Compare");

    await userEvent.click(screen.getByRole("combobox", { name: "Arrays" }));
    await userEvent.click(screen.getByRole("option", { name: "By key" }));
    expect(changes()).toEqual([
      "Moved$[0]−Before:$[1]+After:$[0]",
      "Changed$[1].at−Before:1+After:2",
    ]);

    await userEvent.type(screen.getByRole("textbox", { name: "Ignore" }), "at");
    await userEvent.tab();
    expect(changes()).toHaveLength(1);

    await userEvent.click(screen.getByRole("switch", { name: "Ignore array order" }));
    expect(screen.getByText(/^No differences/)).toBeInTheDocument();
    expect(Object.values(localStorage)).toEqual(['{"arrays":"key","ignoreOrder":true}']);
  });

  it("explains an ignored path that is not valid", async () => {
    await open("1", "1");
    await userEvent.type(screen.getByRole("textbox", { name: "Ignore" }), "$.a.");
    await press("Compare");
    expect(screen.getByText(/“\$\.a\.” is not a path/)).toBeInTheDocument();
  });

  it("says which document is not valid, and goes there", async () => {
    await open("{}", '{\r\n"a": 1,\r\n}');
    await press("Compare");

    expect(screen.getByText(/Changed: Trailing comma after the last item\./)).toBeInTheDocument();
    expect(editor("Original JSON").querySelector(".cm-lintRange-error")).toBeNull();
    expect(editor("Changed JSON").querySelector(".cm-lintRange-error")).toHaveTextContent(/^,$/);
    await press("Line 2, column 7");
    expect(editor("Changed JSON")).toHaveFocus();
  });

  it("swaps and resets the documents", async () => {
    await open("[1]", "[2]");
    await press("Compare");
    await press("Swap sides");
    expect(editor("Original JSON")).toHaveTextContent("[2]");
    expect(editor("Changed JSON")).toHaveTextContent("[1]");
    expect(changes()).toEqual([]);
    expect(marked("Original JSON", "warning")).toEqual([]);

    await press("Reset");
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
  });

  it("remembers both documents only on request", async () => {
    await open('["left"]', '["right"]');
    expect(JSON.stringify(localStorage)).not.toMatch(/left"|right"/);

    const remember = screen.getByRole("switch", { name: "Remember input" });
    await userEvent.click(remember);
    expect(Object.values(localStorage)).toEqual(['["left"]', '["right"]']);
    await userEvent.click(remember);
    expect(Object.values(localStorage)).toEqual([]);
  });
});
