import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { validateJson } from "@devkit/tools-json";

import { render } from "@/test/render";

import JsonSchema from "./json-schema";

// jsdom has no workers. The e2e tests use the real one.
vi.mock("@/hooks/use-task-runner", () => ({
  useTaskRunner: () => ({
    run: (_name: string, { data, schema }: { data: string; schema: string }) =>
      Promise.resolve({ result: validateJson(data, schema), durationMs: 1 }),
    cancel: () => undefined,
    progress: null,
  }),
}));

// Both panes are mounted; on small screens one of them is hidden.
const editor = (name: string) => screen.getByRole("textbox", { name, hidden: true });
const lines = (name: string) =>
  [...editor(name).querySelectorAll(".cm-line")].map((line) => line.textContent);
const schemaOf = () => JSON.parse(lines("Generated schema").join("\n")) as unknown;
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const tab = (name: string) => screen.getByRole("tab", { name });

async function open(text: string, source: "data" | "schema" = "data") {
  const files = screen.getAllByTestId("file-input");
  const input = files[source === "data" ? 0 : 1];
  if (!input) throw new Error("There is no such file button");
  await userEvent.upload(input, new File([text], "file.json"));
  await waitFor(() => {
    const name = source === "data" ? "JSON input" : "JSON Schema";
    expect(editor(name)).not.toHaveTextContent("Paste, type or drop");
  });
}

beforeEach(() => {
  render(<JsonSchema />);
});

afterEach(() => {
  localStorage.clear();
});

describe("Generate", () => {
  it("writes a schema, and again when an option changes", async () => {
    await open('{"mail":"a@example.com"}');
    await press("Generate");
    expect(schemaOf()).toEqual({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: { mail: { type: "string", format: "email" } },
      required: ["mail"],
    });
    expect(tab("Schema")).toHaveAttribute("aria-selected", "true");

    await userEvent.click(screen.getByRole("switch", { name: "Formats" }));
    await userEvent.click(screen.getByRole("switch", { name: "Allow other properties" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Title" }), "Mail");
    expect(schemaOf()).toMatchObject({
      title: "Mail",
      properties: { mail: { type: "string" } },
      additionalProperties: false,
    });
    // The title can say something about the user's data.
    expect(Object.values(localStorage).join()).not.toContain("Mail");
  });

  it("has options for enums", async () => {
    await open('["a","b","a","b"]');
    await press("Generate");
    expect(schemaOf()).toMatchObject({ items: { type: "string" } });

    await userEvent.click(screen.getByRole("combobox", { name: "Texts needed for an enum" }));
    await userEvent.click(screen.getByRole("option", { name: "From 3 texts" }));
    expect(schemaOf()).toMatchObject({ items: { enum: ["a", "b"] } });

    await userEvent.click(screen.getByRole("switch", { name: "Enums" }));
    expect(schemaOf()).toMatchObject({ items: { type: "string" } });
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("marks an error in the JSON and goes there", async () => {
    await open("{\n  'a': 1}");
    await press("Generate");
    expect(editor("JSON input").querySelector(".cm-lintRange-error")).toHaveTextContent("'");
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();
    await press("Line 2, column 3");
    expect(editor("JSON input")).toHaveFocus();
  });
});

describe("Validate", () => {
  beforeEach(async () => {
    await userEvent.click(tab("Validate"));
  });

  it("lists the problems with their paths, and goes to them", async () => {
    await open('{\n  "id": "x",\n  "more": 1\n}');
    await open('{"properties":{"id":{"type":"integer"}},"additionalProperties":false}', "schema");
    await press("Validate");

    expect(await screen.findByText(/doesn’t match the schema: 2 problems/)).toBeVisible();
    const list = within(screen.getByRole("list", { name: "Problems in the JSON" }));
    expect(list.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Expected a whole number, but found a string.$.idLine 2",
      "This property is not allowed.$.moreLine 3",
    ]);
    const marks = [...editor("JSON input").querySelectorAll(".cm-lintRange-error")];
    expect(marks.map((mark) => mark.textContent)).toEqual(['"x"', '"more"']);
    expect(tab("JSON")).toHaveAttribute("aria-selected", "true");

    await userEvent.click(list.getByRole("button", { name: /This property/ }));
    expect(editor("JSON input")).toHaveFocus();
  });

  it("says that the JSON matches", async () => {
    await open("1");
    await open('{"type":"integer"}', "schema");
    await press("Validate");
    expect(await screen.findByText("The JSON matches the schema.")).toBeVisible();
  });

  it("reports a wrong schema as a problem of the schema", async () => {
    await open("1");
    await open('{"type":"strin"}', "schema");
    await press("Validate");

    expect(await screen.findByText(/Schema: Expected one of these values/)).toBeVisible();
    expect(editor("JSON Schema").querySelector(".cm-lintRange-error")).toHaveTextContent("strin");
    expect(editor("JSON input").querySelector(".cm-lintRange-error")).toBeNull();
    expect(tab("Schema")).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText(/match/)).not.toBeInTheDocument();

    await press("Line 1, column 9");
    expect(editor("JSON Schema")).toHaveFocus();
  });

  it("finds two problems in the sample", async () => {
    await press("Load sample");
    await press("Validate");
    expect(await screen.findByText(/2 problems/)).toBeVisible();
  });
});

describe("both modes", () => {
  it("keeps the texts and the generated schema", async () => {
    await open('{"id":1}');
    await press("Generate");
    const generated = lines("Generated schema");

    await userEvent.click(tab("Validate"));
    expect(lines("JSON input")).toEqual(['{"id":1}']);
    await open('{"type":"array"}', "schema");

    await userEvent.click(tab("Generate"));
    expect(lines("JSON input")).toEqual(['{"id":1}']);
    expect(lines("Generated schema")).toEqual(generated);

    await userEvent.click(tab("Validate"));
    expect(lines("JSON Schema")).toEqual(['{"type":"array"}']);
  });

  it("checks with a generated schema", async () => {
    await open('{"id":1}');
    await press("Generate");
    await press("Use to validate");
    await press("Validate");
    expect(await screen.findByText("The JSON matches the schema.")).toBeVisible();
  });

  it("resets everything", async () => {
    await userEvent.click(tab("Validate"));
    await press("Load sample");
    await press("Validate");
    await press("Reset");
    expect(editor("JSON input")).toHaveTextContent("Paste, type or drop JSON…");
    expect(editor("JSON Schema")).toHaveTextContent("Paste, type or drop a JSON Schema…");
    expect(screen.getByRole("status")).toHaveTextContent("Add JSON and a schema");
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
  });
});
