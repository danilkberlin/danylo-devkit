import { fireEvent, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FileDropZone } from "@/components/tool/actions/file-drop-zone";
import { JSON_FILES } from "@/lib/files";
import { render } from "@/test/render";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const onText = vi.fn();
const onChildDrop = vi.fn();
const transfer = (...files: File[]) => ({ dataTransfer: { types: ["Files"], files } });
const content = () => screen.getByText("content");

beforeEach(() => {
  vi.clearAllMocks();
  render(
    <FileDropZone accept={JSON_FILES} onText={onText}>
      <p onDrop={onChildDrop}>content</p>
    </FileDropZone>,
  );
});

describe("FileDropZone", () => {
  it("shows a hint while a file is over it and opens the dropped file", async () => {
    fireEvent.dragOver(content(), transfer());
    expect(screen.getByText("Drop a file here (.json)")).toBeInTheDocument();

    fireEvent.drop(content(), transfer(new File(["[]"], "a.json")));

    expect(screen.queryByText("Drop a file here (.json)")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(onText).toHaveBeenCalledExactlyOnceWith("[]", "a.json");
    });
    expect(onChildDrop).not.toHaveBeenCalled();
  });

  it("hides the hint when the file leaves", () => {
    fireEvent.dragOver(content(), transfer());
    fireEvent.dragLeave(screen.getByTestId("drop-zone"), { relatedTarget: document.body });

    expect(screen.queryByText("Drop a file here (.json)")).not.toBeInTheDocument();
  });

  it("explains why a file is rejected", async () => {
    fireEvent.drop(content(), transfer(new File([], "photo.png", { type: "image/png" })));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("“photo.png” is not a supported file.", {
        description: "Supported: .json",
      });
    });
    expect(onText).not.toHaveBeenCalled();
  });

  it("takes one file at a time", () => {
    fireEvent.drop(content(), transfer(new File([], "a.json"), new File([], "b.json")));

    expect(toast.error).toHaveBeenCalledWith("Drop one file at a time");
  });

  it("leaves dragged text alone", () => {
    fireEvent.drop(content(), { dataTransfer: { types: ["text/plain"], files: [] } });

    expect(onChildDrop).toHaveBeenCalledOnce();
  });
});
