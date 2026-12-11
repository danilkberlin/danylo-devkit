import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CopyButton,
  DownloadButton,
  ResetButton,
  SampleButton,
  UploadButton,
} from "@/components/tool/actions/buttons";
import { JSON_FILES } from "@/lib/files";
import { render } from "@/test/render";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const button = (name: string) => screen.getByRole("button", { name });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe("CopyButton", () => {
  it("copies the text and confirms it", async () => {
    const user = userEvent.setup();
    render(<CopyButton text="hello" />);

    await user.click(button("Copy"));

    expect(await navigator.clipboard.readText()).toBe("hello");
    expect(toast.success).toHaveBeenCalledWith("Copied to clipboard");
  });

  it("explains when the browser blocks the clipboard", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    render(<CopyButton text="hello" />);

    await user.click(button("Copy"));

    expect(toast.error).toHaveBeenCalledWith("Couldn’t copy", expect.anything());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("is disabled without text", () => {
    render(<CopyButton text="" />);

    expect(button("Copy")).toBeDisabled();
  });
});

describe("DownloadButton", () => {
  it("saves the text under the given name and type", async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn((_blob: Blob) => "blob:test");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    let saved: string | undefined;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved = this.download;
    });
    render(<DownloadButton text="{}" filename="out.json" mimeType="application/json" />);

    await user.click(button("Download"));

    const blob = createObjectURL.mock.calls[0]?.[0];
    expect(saved).toBe("out.json");
    expect(blob?.type).toBe("application/json;charset=utf-8");
    expect(await blob?.text()).toBe("{}");
    expect(toast.success).toHaveBeenCalledWith("Saved as out.json");
    vi.unstubAllGlobals();
  });
});

describe("UploadButton", () => {
  it("passes on the file's text, also for the same file twice", async () => {
    const user = userEvent.setup();
    const onText = vi.fn();
    render(<UploadButton accept={JSON_FILES} onText={onText} />);
    const file = new File(['{"a":1}'], "a.json");

    await user.upload(screen.getByTestId("file-input"), file);
    await user.upload(screen.getByTestId("file-input"), file);

    await waitFor(() => {
      expect(onText).toHaveBeenCalledTimes(2);
    });
    expect(onText).toHaveBeenCalledWith('{"a":1}', "a.json");
  });
});

it("SampleButton and ResetButton call their handlers", async () => {
  const user = userEvent.setup();
  const onLoad = vi.fn();
  const onReset = vi.fn();
  render(
    <>
      <SampleButton onLoad={onLoad} />
      <ResetButton onReset={onReset} />
    </>,
  );

  await user.click(button("Load sample"));
  await user.click(button("Reset"));

  expect(onLoad).toHaveBeenCalledOnce();
  expect(onReset).toHaveBeenCalledOnce();
});
