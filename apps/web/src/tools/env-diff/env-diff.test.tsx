import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { render } from "@/test/render";

import EnvDiff from "./env-diff";

// Both panes are mounted; on small screens one of them is hidden.
const editor = (name: "First" | "Second") =>
  screen.getByRole("textbox", { name: `${name} .env file`, hidden: true });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const toggle = (name: string) => userEvent.click(screen.getByRole("switch", { name }));
const table = () => screen.getByRole("table");
const rows = () =>
  within(table())
    .getAllByRole("row")
    .slice(1)
    .map((row) => [...row.children].map((cell) => cell.textContent.replace("••••••", "")));

async function open(left: string, right: string, names = [".env.example", ".env"]) {
  for (const [index, text] of [left, right].entries()) {
    const input = screen.getAllByTestId("file-input")[index];
    if (!input) throw new Error("no file input");
    await userEvent.upload(input, new File([text], names[index] ?? ""));
  }
  await waitFor(() => {
    expect(editor("Second")).not.toHaveTextContent("Paste, type or drop");
  });
}

async function report(): Promise<string> {
  await press("Copy report");
  return navigator.clipboard.readText();
}

beforeEach(() => {
  userEvent.setup();
  render(<EnvDiff />);
});

afterEach(() => {
  localStorage.clear();
});

describe("EnvDiff", () => {
  it("shows the state of every variable in both files", async () => {
    await open("A=1\nB=2\nC=\nD=4", "B=3\nexport C=''\nD='4'\nE=5");

    expect(rows()).toEqual([
      ["A", "Hidden", "Not set", "Missing"],
      ["B", "Hidden", "Hidden", "Different"],
      ["C", "Empty", "Empty", "Same"],
      ["D", "Hidden", "Hidden", "Same"],
      ["E", "Not set", "Hidden", "Extra"],
    ]);
    const counts = within(screen.getByRole("list", { name: "Number of variables" }));
    expect(counts.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "1 missing",
      "1 extra",
      "1 different",
      "2 the same",
    ]);
  });

  it("has no values in the page until each one is revealed", async () => {
    await open("KEY=hunter1\n# OLD=hunter2\nhunter3 4\nX=hunter5#hunter6", "KEY=hunter7");
    expect(document.documentElement.outerHTML).not.toContain("hunter");
    expect(editor("First")).toHaveTextContent("KEY=••••••# OLD=••••••");

    await press("Show KEY in .env");
    expect(document.documentElement.outerHTML.match(/hunter\d/g)).toEqual(["hunter7"]);
    await press("Hide KEY in .env");
    expect(document.documentElement.outerHTML).not.toContain("hunter");
  });

  it("shows the values in an editor only on request, and hides those of the next file", async () => {
    await open("KEY=hunter1", "KEY=hunter2");
    await press("Show values in the first file");
    expect(editor("First")).toHaveTextContent("KEY=hunter1");
    expect(editor("Second")).toHaveTextContent("KEY=••••••");
    await press("Show KEY in .env");

    await open("KEY=hunter3", "KEY=hunter4");
    expect(document.documentElement.outerHTML).not.toContain("hunter");
  });

  it("compares only names", async () => {
    await open("A=1\nB=2", "A=x\nC=");
    await toggle("Names only");

    expect(rows()).toEqual([
      ["A", "Set", "Set", "In both"],
      ["B", "Set", "Not set", "Missing"],
      ["C", "Not set", "Set", "Extra"],
    ]);
    expect(screen.queryByRole("button", { name: /^Show A/ })).not.toBeInTheDocument();
    await toggle("Only differences");
    expect(rows().map(([name]) => name)).toEqual(["B", "C"]);
  });

  it("says when there are no differences", async () => {
    await open("A=1", "export A='1'");
    expect(screen.getByText(/^No differences\. .* same values\.$/)).toBeInTheDocument();
    await toggle("Only differences");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await open("# nothing", "# nothing");
    expect(screen.getByText("There are no variables in the two files.")).toBeInTheDocument();
  });

  it("marks secrets and duplicates, and goes to the problem", async () => {
    await open("API_KEY=1\nPORT=1\nPORT=2", "API_KEY=2\nPORT=2");
    expect(rows()).toEqual([
      ["API_KEYSecret", "Hidden", "Hidden", "Different"],
      ["PORT", "HiddenLines 2, 3", "Hidden", "Same"],
    ]);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(".env.example: “PORT” is already set on line 2.");
    await press("Line 3, column 1");
    expect(editor("First")).toHaveFocus();
  });

  it("only counts the problems after the first ones", async () => {
    await open("not a variable\n".repeat(13), "A=1");
    expect(screen.getAllByText(/doesn't set a variable/)).toHaveLength(10);
    expect(screen.getByText(/There are 3 more problems/)).toBeInTheDocument();
  });

  it("writes a report without values", async () => {
    await open("A=hunter1\nB=hunter2\nB=hunter3\nC=1", "B=hunter4\nD=hunter5\nC=1");
    expect(await report()).toBe(`# Environment Diff

.env.example compared with .env. This report contains names only, no values.

## Missing in .env (1)

- \`A\`

## Only in .env (1)

- \`D\`

## Different values (1)

- \`B\`

## Set more than once in .env.example (1)

- \`B\` (lines 2, 3)
`);

    await toggle("Names only");
    expect(await report()).not.toContain("Different values");
  });

  it("tells files with the same name apart and swaps them", async () => {
    await open("A=1", "B=1", [".env", ".env"]);
    const headers = () =>
      within(table())
        .getAllByRole("columnheader")
        .map((header) => header.textContent);
    expect(headers()).toEqual(["Variable", "First file", "Second file", "Status"]);

    await open("A=1", "B=1");
    expect(headers()).toEqual(["Variable", ".env.example", ".env", "Status"]);
    await press("Swap sides");
    expect(headers()).toEqual(["Variable", ".env", ".env.example", "Status"]);
    expect(rows().map(([name, , , status]) => [name, status])).toEqual([
      ["B", "Missing"],
      ["A", "Extra"],
    ]);
  });

  it("loads the sample, resets and saves no file", async () => {
    await press("Load sample");
    expect(rows()).toHaveLength(9);
    expect(JSON.stringify({ ...localStorage })).not.toContain("PORT");
    expect(screen.queryByRole("switch", { name: "Remember input" })).not.toBeInTheDocument();

    await press("Reset");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText("Add two .env files to compare them")).toBeInTheDocument();
  });

  it("explains that a file is too large", async () => {
    await open("A=1", `A=${"x".repeat(1_000_000)}`);
    expect(screen.getByRole("status")).toHaveTextContent(".env: The file is longer than");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows the first rows of very many", async () => {
    const many = Array.from({ length: 1200 }, (_, index) => `V${index}=`).join("\n");
    await open(many, "V0=");
    expect(rows()).toHaveLength(1000);
    expect(screen.getByText(/The table shows the first 1,000 variables/)).toBeInTheDocument();
  }, 20_000);
});
