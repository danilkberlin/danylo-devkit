import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { render } from "@/test/render";

import UrlEncoder from "./url-encoder";

// Both panes are mounted; on small screens one of them is hidden.
const editor = (name: string) => screen.getByRole("textbox", { name, hidden: true });
const text = (name: string) =>
  [...editor(name).querySelectorAll(".cm-line")].map((line) => line.textContent).join("\n");
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const openTab = (name: string) => userEvent.click(screen.getByRole("tab", { name }));

function paste(name: string, content: string) {
  fireEvent.paste(editor(name), { clipboardData: { getData: () => content } });
}

async function choose(option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: "What the text is" }));
  await userEvent.click(screen.getByRole("option", { name: option }));
}

beforeEach(() => {
  render(<UrlEncoder />);
});

afterEach(() => {
  localStorage.clear();
});

describe("encoding and decoding", () => {
  it("encodes in every mode and saves only the mode", async () => {
    paste("Text to encode", "/a b?c=é");
    expect(text("Encoded text")).toBe("%2Fa%20b%3Fc%3D%C3%A9");
    await choose("Whole URL");
    expect(text("Encoded text")).toBe("/a%20b?c=%C3%A9");
    await choose("Form data");
    expect(text("Encoded text")).toBe("%2Fa+b%3Fc%3D%C3%A9");
    expect(Object.values(localStorage)).toEqual(['{"mode":"form"}']);
  });

  it("decodes, marks a wrong escape and jumps to it", async () => {
    await openTab("Decode");
    paste("Text to decode", "caf%C3%A9 100%");
    expect(await screen.findByText(/“%” is not a valid escape\./)).toBeInTheDocument();
    expect(editor("Text to decode").querySelector(".cm-lintRange-error")).toHaveTextContent("%");
    await press("Line 1, column 14");
    expect(editor("Text to decode")).toHaveFocus();

    await press("Load sample");
    expect(text("Decoded text")).toBe("Grüße & 100% coffee?");
    await press("Reset");
    expect(text("Decoded text")).toBe("");
  });
});

describe("parsing", () => {
  const field = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });
  const params = () =>
    screen
      .queryAllByRole("listitem")
      .map((item) => [...item.querySelectorAll("input")].map((input) => input.value));

  beforeEach(async () => {
    await openTab("Parse");
  });

  it("shows the parts of the sample", async () => {
    await press("Load sample");
    for (const part of ["https", "shop.example.com", "8443", "/search/café", "reviews"]) {
      expect(screen.getByText(part)).toBeInTheDocument();
    }
    expect(params()).toEqual([
      ["q", "flat white"],
      ["size", "250 ml"],
      ["sort", ""],
    ]);
  });

  it("updates the URL when the table changes, and keeps the focus", async () => {
    paste("URL to parse", "https://a.b/?x=1+2&y=3#end");
    await userEvent.type(field("Value of parameter 2"), " & 4");
    expect(text("URL to parse")).toBe("https://a.b/?x=1+2&y=3%20%26%204#end");
    expect(field("Value of parameter 2")).toHaveFocus();

    await press("Add parameter");
    expect(field("Name of parameter 3")).toHaveFocus();
    expect(text("URL to parse")).toBe("https://a.b/?x=1+2&y=3%20%26%204#end");
    await userEvent.keyboard("new");
    expect(text("URL to parse")).toBe("https://a.b/?x=1+2&y=3%20%26%204&new=#end");

    await press("Remove parameter 1");
    expect(text("URL to parse")).toBe("https://a.b/?y=3%20%26%204&new=#end");
    expect(screen.getByRole("button", { name: "Add parameter" })).toHaveFocus();
  });

  it("updates the table when the URL changes", () => {
    paste("URL to parse", "/search?q=tea");
    expect(params()).toEqual([["q", "tea"]]);
    paste("URL to parse", "&page=2");
    expect(params()).toHaveLength(2);
  });

  it("warns about a wrong escape and explains an invalid URL", async () => {
    paste("URL to parse", "https://a.b/?x=%zz");
    expect(await screen.findByText(/“%zz” is not a valid escape\./)).toBeInTheDocument();
    expect(params()).toEqual([["x", "%zz"]]);

    await press("Reset");
    paste("URL to parse", "https://");
    expect(await screen.findByText(/This is not a valid URL\./)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add parameter" })).not.toBeInTheDocument();
  });
});
