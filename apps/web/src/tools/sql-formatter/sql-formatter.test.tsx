import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { render } from "@/test/render";

import SqlFormatter from "./sql-formatter";

// Both panes are mounted; on small screens one of them is hidden.
const editor = (name: string) => screen.getByRole("textbox", { name, hidden: true });
const lines = (name: string) =>
  [...editor(name).querySelectorAll(".cm-line")].map((line) => line.textContent);
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

async function choose(list: string, option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: list }));
  await userEvent.click(screen.getByRole("option", { name: option }));
}

async function open(text: string) {
  await userEvent.upload(screen.getByTestId("file-input"), new File([text], "query.sql"));
  await waitFor(() => {
    expect(editor("SQL input")).not.toHaveTextContent("Paste, type or drop");
  });
}

beforeEach(() => {
  render(<SqlFormatter />);
});

afterEach(() => {
  localStorage.clear();
});

describe("SqlFormatter", () => {
  it("formats and minifies", async () => {
    await open("select a,\n b -- note\n");

    await press("Format");
    expect(lines("SQL output")).toEqual(["select", "  a,", "  b -- note"]);
    expect(screen.getByRole("tab", { name: "Output" })).toHaveAttribute("aria-selected", "true");

    await press("Minify");
    expect(lines("SQL output")).toEqual(["select a,b -- note"]);
    await userEvent.click(screen.getByRole("switch", { name: "Minify without comments" }));
    expect(lines("SQL output")).toEqual(["select a,b"]);
  });

  it("applies changed settings to the output and saves them", async () => {
    await open("select `a` # note");
    await press("Format");
    expect(screen.getByRole("status")).toHaveTextContent("Unexpected “`a`”.");

    await choose("Dialect", "MySQL");
    expect(lines("SQL output")).toEqual(["select", "  `a` # note"]);
    await choose("Keywords", "KEYWORDS in upper case");
    await choose("Indentation", "4 spaces");
    expect(lines("SQL output")).toEqual(["SELECT", "    `a` # note"]);

    expect(Object.values(localStorage)).toEqual([
      '{"dialect":"mysql","indent":4,"keywordCase":"upper","stripComments":false}',
    ]);
  });

  it("marks the position of an error and goes there", async () => {
    await open("select 1,\r\n  (2");
    await press("Format");

    expect(screen.getByRole("status")).toHaveTextContent("The bracket is not closed.");
    expect(editor("SQL input").querySelector(".cm-lintRange-error")).toHaveTextContent("(");
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();

    await press("Line 2, column 3");
    expect(editor("SQL input")).toHaveFocus();
  });

  it("formats the sample and resets", async () => {
    await press("Load sample");
    await press("Format");
    expect(lines("SQL output").slice(0, 3)).toEqual([
      "-- Best customers of the year",
      "select",
      "  c.id,",
    ]);

    await press("Reset");
    expect(lines("SQL output")).toEqual([""]);
    expect(screen.getByRole("status")).toHaveTextContent("Add SQL, then press Format or Minify");
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
  });
});
