import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { render } from "@/test/render";

import Base64 from "./base64";
import { MAX_ENCODE_BYTES } from "./encode-panel";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const PNG = "iVBORw0KGgoAAAANSUhEUg==";

// Both panes are mounted; on small screens one of them is hidden.
const editor = (name: string) => screen.getByRole("textbox", { name, hidden: true });
const text = (name: string) =>
  [...editor(name).querySelectorAll(".cm-line")].map((line) => line.textContent).join("\n");
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

function paste(name: string, content: string) {
  fireEvent.paste(editor(name), { clipboardData: { getData: () => content } });
}

async function choose(option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: "Output format" }));
  await userEvent.click(screen.getByRole("option", { name: option }));
}

beforeEach(() => {
  vi.clearAllMocks();
  render(<Base64 />);
});

afterEach(() => {
  localStorage.clear();
});

describe("encoding", () => {
  it("encodes text in every format and saves only the format", async () => {
    paste("Text to encode", "Привіт>>??👋");
    const standard = Buffer.from("Привіт>>??👋").toString("base64");
    expect(text("Base64 output")).toBe(standard);

    await choose("URL-safe");
    expect(text("Base64 output")).toBe(Buffer.from("Привіт>>??👋").toString("base64url"));
    await choose("Data URL");
    expect(text("Base64 output")).toBe(`data:text/plain;charset=utf-8;base64,${standard}`);
    expect(Object.values(localStorage)).toEqual(['{"style":"dataUrl"}']);
  });

  it("encodes a file, and goes back to the text when it is closed", async () => {
    paste("Text to encode", "hi");
    await choose("Data URL");
    const bytes = Uint8Array.from(Buffer.from(PNG, "base64"));
    await userEvent.upload(screen.getByTestId("file-input"), new File([bytes], "dot"));
    await waitFor(() => {
      expect(text("Base64 output")).toBe(`data:image/png;base64,${PNG}`);
    });
    expect(screen.getByText("dot")).toBeInTheDocument();

    await press("Close file");
    expect(text("Text to encode")).toBe("hi");
    expect(text("Base64 output")).toBe("data:text/plain;charset=utf-8;base64,aGk=");
  });

  it("rejects files that are too large", async () => {
    const file = new File([], "video.mp4");
    Object.defineProperty(file, "size", { value: MAX_ENCODE_BYTES + 1 });
    await userEvent.upload(screen.getByTestId("file-input"), file);
    expect(toast.error).toHaveBeenCalledWith("“video.mp4” is too large.", {
      description: "The limit is 10 MB.",
    });
    expect(text("Base64 output")).toBe("");
  });

  it("clears everything", async () => {
    await press("Load sample");
    expect(text("Base64 output")).not.toBe("");
    await press("Reset");
    expect(text("Base64 output")).toBe("");
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
  });
});

describe("decoding", () => {
  beforeEach(async () => {
    await userEvent.click(screen.getByRole("tab", { name: "Decode" }));
  });

  it("shows text", () => {
    paste("Base64 to decode", "0J/RgNC40LLRltGCIPCfkYs");
    expect(text("Decoded text")).toBe("Привіт 👋");
    expect(screen.getByText("Text, 17 bytes")).toBeInTheDocument();
  });

  it("previews an image", () => {
    paste("Base64 to decode", PNG);
    expect(screen.getByRole("img", { name: "Preview of the decoded image" })).toHaveAttribute(
      "src",
      `data:image/png;base64,${PNG}`,
    );
    expect(screen.getByText("image/png, 16 bytes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Download" })).toBeEnabled();
  });

  it("shows an SVG as image and text", async () => {
    await press("Load sample");
    expect(screen.getByRole("img", { name: "Preview of the decoded image" })).toBeInTheDocument();
    expect(text("Decoded text")).toContain("<svg");
  });

  it("offers other content as a file", () => {
    paste("Base64 to decode", "/wD/AA==");
    expect(screen.getByText("Unknown file type, 4 bytes")).toBeInTheDocument();
    expect(screen.getByText(/^This is not text\./)).toBeInTheDocument();
  });

  it("marks a wrong character and jumps to it", async () => {
    paste("Base64 to decode", "SGVs\nbG*8");
    expect(await screen.findByText(/“\*” is not allowed in Base64\./)).toBeInTheDocument();
    expect(editor("Base64 to decode").querySelector(".cm-lintRange-error")).toHaveTextContent("*");
    await press("Line 2, column 3");
    expect(editor("Base64 to decode")).toHaveFocus();
  });
});
