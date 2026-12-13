import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { render } from "@/test/render";

import { JsonTreeView } from "./json-tree-view";

const JSON_TEXT = '{"user":{"id":1,"tags":["a","b"]},"ok":true}';

function setup(text = JSON_TEXT) {
  const user = userEvent.setup();
  const view = (value: string) => <JsonTreeView text={value} aria-label="Tree" empty="Nothing" />;
  const { rerender } = render(view(text));
  return {
    user,
    show: (value: string) => {
      rerender(view(value));
    },
  };
}

const items = () => screen.getAllByRole("treeitem").map((item) => item.textContent);
const selected = () => screen.getByRole("treeitem", { selected: true });

describe("JsonTreeView", () => {
  it("shows keys, values and types", () => {
    setup();
    expect(items()).toEqual([
      "2 keysobject",
      "user:2 keysobject",
      "id:1number",
      "tags:2 itemsarray",
      '0:"a"string',
      '1:"b"string',
      "ok:trueboolean",
    ]);
    const tags = screen.getByRole("treeitem", { name: /tags/ });
    expect(tags).toHaveAttribute("aria-level", "3");
    expect(tags).toHaveAttribute("aria-posinset", "2");
    expect(tags).toHaveAttribute("aria-expanded", "true");
  });

  it("keeps keys with line breaks on one line", () => {
    setup(JSON.stringify({ "a\nb": 1 }));
    expect(items()).toEqual(["1 keyobject", "a\\nb:1number"]);
  });

  it("is used with the keyboard", async () => {
    const { user } = setup();
    const tree = screen.getByRole("tree", { name: "Tree" });
    await user.click(selected());
    tree.focus();

    await user.keyboard("{ArrowDown}");
    expect(selected()).toHaveTextContent("user:");
    expect(tree).toHaveAttribute("aria-activedescendant", selected().id);

    await user.keyboard("{ArrowLeft}");
    expect(items()).toHaveLength(3);
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(selected()).toHaveTextContent("id:");
    await user.keyboard("{ArrowLeft}");
    expect(selected()).toHaveTextContent("user:");
    await user.keyboard("{End}");
    expect(selected()).toHaveTextContent("ok:");
    await user.keyboard("{Home}{Enter}");
    expect(items()).toHaveLength(1);
  });

  it("opens and closes with the mouse, and all at once", async () => {
    const { user } = setup();
    const toggle = within(screen.getByRole("treeitem", { name: /user/ })).getByTestId("toggle");
    await user.click(toggle);
    expect(items()).toHaveLength(3);

    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect(items()).toHaveLength(7);
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(items()).toHaveLength(3);
  });

  it("goes through the matches and opens what they are in", async () => {
    const { user } = setup('{"a":{"name":"x"},"b":["name"]}');
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    await user.type(screen.getByRole("searchbox"), "NAME");
    expect(screen.getByText("2 matches")).toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(selected()).toHaveTextContent('name:"x"');
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(selected()).toHaveTextContent('0:"name"');
    await user.keyboard("{Enter}");
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
    await user.keyboard("{Shift>}{Enter}{/Shift}");
    expect(screen.getByText("2 of 2")).toBeInTheDocument();

    await user.type(screen.getByRole("searchbox"), "?");
    expect(screen.getByText("No matches")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next match" })).toBeDisabled();
  });

  it.each([
    ["Copy value", '["a","b"]'],
    ["Copy JSONPath", "$.user.tags"],
    ["Copy JS path", "data.user.tags"],
  ])("%s", async (name, text) => {
    const { user } = setup();
    await user.click(screen.getByRole("treeitem", { name: /tags/ }));
    await user.click(screen.getByRole("button", { name }));
    expect(await navigator.clipboard.readText()).toBe(text);
  });

  it("starts again with other JSON", async () => {
    const { user, show } = setup();
    await user.click(screen.getByRole("treeitem", { name: /ok/ }));
    show("[1]");
    expect(items()).toEqual(["1 itemarray", "0:1number"]);
    expect(selected()).toHaveTextContent("1 item");
  });

  it("renders only a part of a large tree", () => {
    setup(JSON.stringify(Array.from({ length: 10_000 }, (_, i) => i)));
    expect(items().length).toBeLessThan(100);
  });

  it("explains why there is no tree", () => {
    const { show } = setup("");
    expect(screen.getByText("Nothing")).toBeInTheDocument();
    show(`[${"1,".repeat(500_000)}1]`);
    expect(screen.getByText(/more than 500,000 values/)).toBeInTheDocument();
  });
});
