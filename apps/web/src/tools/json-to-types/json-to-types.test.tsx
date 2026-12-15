import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { render } from "@/test/render";

import JsonToTypes from "./json-to-types";

// Both panes are mounted; on small screens one of them is hidden.
const editor = (name: string) => screen.getByRole("textbox", { name, hidden: true });
const output = () =>
  [...editor("Generated types").querySelectorAll(".cm-line")].map((line) => line.textContent);
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const toggle = (name: string) => userEvent.click(screen.getByRole("switch", { name }));

async function choose(list: string, option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: list }));
  await userEvent.click(screen.getByRole("option", { name: option }));
}

async function open(text: string) {
  await userEvent.upload(screen.getByTestId("file-input"), new File([text], "data.json"));
  await waitFor(() => {
    expect(editor("JSON input")).not.toHaveTextContent("Paste, type or drop");
  });
}

beforeEach(() => {
  render(<JsonToTypes />);
});

afterEach(() => {
  localStorage.clear();
});

describe("JsonToTypes", () => {
  it("generates types, and again as soon as the language changes", async () => {
    await open('{"id":1}');
    expect(output()).toEqual([""]);

    await press("Generate");
    expect(output()).toEqual(["export interface Root {", "  id: number;", "}", ""]);
    expect(screen.getByRole("tab", { name: "Types" })).toHaveAttribute("aria-selected", "true");

    await choose("Language", "Zod");
    expect(output()).toEqual([
      'import { z } from "zod";',
      "",
      "export const RootSchema = z.object({",
      "  id: z.number(),",
      "});",
      "export type Root = z.infer<typeof RootSchema>;",
      "",
    ]);
    expect(screen.queryByRole("combobox", { name: "Declarations" })).not.toBeInTheDocument();
  });

  it("applies the options and saves them, but not the name", async () => {
    await open('{"a":null}');
    await press("Generate");
    await choose("Declarations", "type");
    await toggle("Export");
    await toggle("Null means missing");
    await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "my order");

    expect(output()).toEqual(["type MyOrder = {", "  a?: null;", "};", ""]);
    expect(Object.values(localStorage)).toEqual([
      '{"target":"typescript","declaration":"type","exported":false,"nullAsMissing":true,"pythonNaming":"snake","phpNaming":"camel","javaStyle":"record","jackson":true}',
    ]);
  });

  it("writes Python and PHP, with names in the style of each", async () => {
    await open('{"giftWrap":true}');
    await press("Generate");

    await choose("Language", "Python (Pydantic)");
    expect(output()).toContain('    gift_wrap: bool = Field(alias="giftWrap")');
    expect(screen.queryByRole("switch", { name: "Export" })).not.toBeInTheDocument();
    await choose("Property names", "camelCase");
    expect(output()).toContain("    giftWrap: bool");

    await choose("Language", "PHP");
    expect(output()).toContain("        public bool $giftWrap,");
    await choose("Property names", "snake_case");
    expect(output()).toContain("        public bool $gift_wrap,");
  });

  it("writes Java, as records or classes", async () => {
    await open('{"gift-wrap":true}');
    await press("Generate");

    await choose("Language", "Java");
    expect(output()).toContain('    @JsonProperty("gift-wrap") boolean giftWrap');
    await toggle("Jackson annotations");
    expect(output()).toContain('    boolean giftWrap // JSON key "gift-wrap"');
    await choose("Declarations", "class");
    expect(output()).toContain("    public boolean isGiftWrap() {");
  });

  it("marks the position of an error and goes there", async () => {
    await open("{\r\n  'a': 1}");
    await press("Generate");

    expect(editor("JSON input").querySelector(".cm-lintRange-error")).toHaveTextContent("'");
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();
    await press("Line 2, column 3");
    expect(editor("JSON input")).toHaveFocus();
  });

  it("warns about duplicate keys", async () => {
    await open('{"a":1,"a":"x"}');
    await press("Generate");
    expect(output()).toContain("  a: string;");
    expect(screen.getByRole("status")).toHaveTextContent("Only the last one is used.");
  });

  it("generates types for the sample and resets", async () => {
    await press("Load sample");
    await press("Generate");
    expect(output()).toContain("export interface BillingAddress {");
    expect(output()).toContain("  name: string | null;");
    expect(output()).toContain("  discount?: number;");

    await press("Reset");
    expect(output()).toEqual([""]);
    expect(screen.getByRole("status")).toHaveTextContent("Add JSON, then press Generate");
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
  });
});
