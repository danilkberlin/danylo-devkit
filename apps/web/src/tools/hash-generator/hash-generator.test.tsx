import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { hashBlob, type HashOptions } from "@devkit/tools-security";

import { render } from "@/test/render";

import HashGenerator from "./hash-generator";

// jsdom has no workers: the task runs on the page.
vi.mock("@/hooks/use-task-runner", () => ({
  useTaskRunner: () => ({
    run: async (_name: string, { blob, options }: { blob: Blob; options: HashOptions }) => ({
      result: await hashBlob(blob, options),
      durationMs: 5,
    }),
    cancel: vi.fn(),
    progress: null,
  }),
}));

const MD5 = "900150983cd24fb0d6963f7d28e17f72";
const SHA256 = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

// Both panes are mounted; on small screens one of them is hidden.
const input = () => screen.getByRole("textbox", { name: "Text to hash", hidden: true });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const items = () => screen.queryAllByRole("listitem").map((item) => item.textContent);
const status = () => screen.getByRole("status");

function paste(text: string) {
  fireEvent.paste(input(), { clipboardData: { getData: () => text } });
}

beforeEach(() => {
  render(<HashGenerator />);
});

afterEach(() => {
  localStorage.clear();
});

describe("Hash Generator", () => {
  it("hashes text and marks weak algorithms", async () => {
    paste("abc");
    await press("Calculate");

    const list = await screen.findByRole("list", { name: "Hashes" });
    expect(within(list).getByText(MD5)).toBeInTheDocument();
    expect(within(list).getByText(SHA256)).toBeInTheDocument();
    expect(
      items()
        .filter((text) => text.includes("Not for security"))
        .map((text) => text.split("Not")[0]),
    ).toEqual(["MD5", "SHA-1"]);
  });

  it("drops the hashes when the text changes", async () => {
    await press("Calculate");
    await screen.findByText("d41d8cd98f00b204e9800998ecf8427e");
    paste("abc");
    expect(items()).toEqual([]);
  });

  it("saves the algorithms and the format, but not the input, key or expected hash", async () => {
    paste("private text");
    for (const name of ["MD5", "SHA-1", "SHA-512"]) {
      await userEvent.click(screen.getByRole("checkbox", { name }));
    }
    await userEvent.click(screen.getByRole("switch", { name: /HMAC/ }));
    await userEvent.type(screen.getByRole("textbox", { name: "Key" }), "private key");
    await userEvent.type(screen.getByRole("textbox", { name: "Compare with" }), "private hash");
    await userEvent.click(screen.getByRole("combobox", { name: "Output format" }));
    await userEvent.click(screen.getByRole("option", { name: "Base64" }));
    await press("Calculate");

    await waitFor(() => {
      expect(items()).toHaveLength(1);
    });
    expect(Object.values(localStorage)).toEqual(['{"algorithms":["SHA-256"],"format":"base64"}']);
  });

  it("calculates HMACs and explains a wrong key", async () => {
    paste("what do ya want for nothing?");
    await userEvent.click(screen.getByRole("switch", { name: /HMAC/ }));
    await press("Calculate");
    expect(status()).toHaveTextContent("The key is empty.");

    await userEvent.type(screen.getByRole("textbox", { name: "Key" }), "Jefe");
    await press("Calculate");
    expect(await screen.findByText("HMAC with SHA-256")).toBeInTheDocument();
    expect(
      screen.getByText("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"),
    ).toBeInTheDocument();
  });

  it("asks for an algorithm when none is chosen", async () => {
    for (const name of ["MD5", "SHA-1", "SHA-256", "SHA-512"]) {
      await userEvent.click(screen.getByRole("checkbox", { name }));
    }
    await press("Calculate");
    expect(status()).toHaveTextContent("Choose at least one algorithm.");
  });

  it("hashes a file of any type when it is opened", async () => {
    await userEvent.upload(
      screen.getByTestId("file-input"),
      new File(["abc"], "photo.png", { type: "image/png" }),
    );
    expect(await screen.findByText(SHA256)).toBeInTheDocument();
    expect(screen.getByText("photo.png")).toBeInTheDocument();
    expect(screen.getByText("3 bytes")).toBeInTheDocument();

    await press("Close file");
    expect(items()).toEqual([]);
    expect(input()).toBeInTheDocument();
  });

  it.each([
    [`${SHA256}  abc.txt`, "It matches SHA-256."],
    [MD5.replace("9", "8"), /^It doesn’t match\./],
    [SHA256.slice(3), "This is not a complete hash in hex or base64."],
  ])("compares with %s", async (expected, message) => {
    paste("abc");
    await userEvent.type(screen.getByRole("textbox", { name: "Compare with" }), expected);
    await press("Calculate");
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("names the algorithm that is missing for a comparison", async () => {
    await userEvent.click(screen.getByRole("checkbox", { name: "SHA-256" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Compare with" }), SHA256);
    await press("Calculate");
    expect(await screen.findByText(/^This looks like SHA-256 or SHA3-256\./)).toBeInTheDocument();
  });

  it("clears everything", async () => {
    await press("Load sample");
    await press("Calculate");
    await press("Reset");
    expect(items()).toEqual([]);
    expect(input()).not.toHaveTextContent("fox");
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
  });
});
