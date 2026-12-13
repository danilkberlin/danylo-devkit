import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { render } from "@/test/render";

import UuidGenerator from "./uuid-generator";

// Both panes are mounted; on small screens one of them is hidden.
const editor = (name: string) => screen.getByRole("textbox", { name, hidden: true });
const lines = () =>
  [...editor("Generated UUIDs").querySelectorAll(".cm-line")].map((line) => line.textContent);
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

async function choose(select: string, option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: select }));
  await userEvent.click(screen.getByRole("option", { name: option }));
}

async function setCount(count: string) {
  const field = screen.getByRole("spinbutton", { name: "How many" });
  await userEvent.clear(field);
  if (count) await userEvent.type(field, count);
}

beforeEach(() => {
  render(<UuidGenerator />);
});

afterEach(() => {
  localStorage.clear();
});

describe("generating", () => {
  it("makes as many UUIDs as asked, and rewrites them in other formats", async () => {
    await setCount("3");
    await press("Generate");
    const uuids = lines();
    expect(uuids).toHaveLength(3);
    for (const uuid of uuids) expect(uuid).toMatch(/^[0-9a-f-]{13}-4[0-9a-f-]{21}$/);

    await choose("Format", "In braces");
    await userEvent.click(screen.getByRole("switch", { name: "Upper case" }));
    expect(lines()).toEqual(uuids.map((uuid) => `{${uuid?.toUpperCase()}}`));
    expect(Object.values(localStorage)).toEqual([
      '{"version":4,"count":3,"style":"braces","uppercase":true}',
    ]);
  });

  it.each(["", "0", "1001", "1.5"])(
    "explains the count “%s” and doesn't save it",
    async (count) => {
      await setCount(count);
      await press("Generate");
      expect(screen.getByRole("status")).toHaveTextContent(
        "The number of UUIDs must be from 1 to 1000.",
      );
      expect(lines()).toEqual([""]);
      expect(JSON.stringify(localStorage)).not.toMatch(/"count\\?":(0|1001|1\.5|null)/);
    },
  );

  it("makes version 5 from names, and drops the result when a name changes", async () => {
    await choose("Version", "Version 5 – from names");
    const names = screen.getByRole("textbox", { name: "Names, one per line" });
    await userEvent.type(names, "www.example.com");
    await press("Generate");
    await waitFor(() => {
      expect(lines()).toEqual(["2ed6657d-e927-568b-95e1-2665a8aea6a2"]);
    });

    await userEvent.type(names, "x");
    expect(lines()).toEqual([""]);
    expect(JSON.stringify(localStorage)).not.toContain("example");
  });

  it("checks your own namespace", async () => {
    await choose("Version", "Version 5 – from names");
    await choose("Namespace", "Your own");
    await userEvent.type(screen.getByRole("textbox", { name: "UUID of the namespace" }), "abc");
    await press("Generate");
    expect(await screen.findByText(/The namespace is not a UUID\./)).toBeInTheDocument();
  });

  it("runs with the keyboard", async () => {
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => {
      expect(lines()[0]).toHaveLength(36);
    });
  });
});

describe("inspecting", () => {
  const paste = (text: string) => {
    fireEvent.paste(editor("UUID to inspect"), { clipboardData: { getData: () => text } });
  };

  beforeEach(async () => {
    await userEvent.click(screen.getByRole("tab", { name: "Inspect" }));
  });

  it("shows the version and the time of the sample", async () => {
    await press("Load sample");
    expect(screen.getByText("Version 7: time-ordered and random")).toBeInTheDocument();
    expect(screen.getByText("2022-02-22T19:22:22.000Z")).toBeInTheDocument();
    expect(screen.getByText("RFC 9562 (standard)")).toBeInTheDocument();

    await press("Reset");
    expect(screen.getByText("The details of the UUID appear here.")).toBeInTheDocument();
  });

  it.each([
    ["{6BA7B810-9DAD-11D1-80B4-00C04FD430C8}", "00:c0:4f:d4:30:c8"],
    ["00000000000000000000000000000000", "Nil UUID: all bits are 0. It stands for “no value”."],
    ["017f22e2-79b0-9cc3-98c4-dc0c0c07398f", "Version 9: not defined by the standard"],
    ["017f22e2-79b0-7cc3-c8c4-dc0c0c07398f", "Microsoft (obsolete)"],
  ])("explains %s", async (uuid, text) => {
    paste(uuid);
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("marks a wrong character and jumps to it", async () => {
    paste("017f22e2-79b0-7cc3-98c4-dc0c0c07398z");
    expect(await screen.findByText(/“z” is not allowed in a UUID\./)).toBeInTheDocument();
    expect(editor("UUID to inspect").querySelector(".cm-lintRange-error")).toHaveTextContent("z");
    await press("Line 1, column 36");
    expect(editor("UUID to inspect")).toHaveFocus();
  });
});
