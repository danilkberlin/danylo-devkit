import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { err, ok } from "@devkit/core";

import { StatusPanel } from "@/components/tool/status-panel";
import { timed } from "@/lib/timed";
import { render } from "@/test/render";

const failed = {
  result: err({
    code: "trailing-comma",
    message: "Trailing comma.",
    hint: "Remove the comma.",
    line: 3,
    column: 7,
  }),
  durationMs: 1,
};

describe("StatusPanel", () => {
  it("shows the idle text before the first run", () => {
    render(<StatusPanel run={null} idle="Waiting for input" />);

    expect(screen.getByText("Waiting for input")).toBeInTheDocument();
  });

  it("shows progress instead of the last run, and cancels", async () => {
    const onCancel = vi.fn();
    render(<StatusPanel run={failed} running={{ progress: 0.25, onCancel }} />);

    expect(screen.getByRole("progressbar", { name: "Progress" })).toHaveValue(0.25);
    expect(screen.queryByText("Error:")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("shows an error with its hint and jumps to its position", async () => {
    const user = userEvent.setup();
    const onSelectPosition = vi.fn();
    render(<StatusPanel run={failed} onSelectPosition={onSelectPosition} />);

    expect(screen.getByText("Error:")).toBeInTheDocument();
    expect(screen.getByText("Remove the comma.")).toBeInTheDocument();
    expect(screen.queryByText(/Done in/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Line 3, column 7" }));
    expect(onSelectPosition).toHaveBeenCalledExactlyOnceWith(
      { line: 3, column: 7 },
      expect.objectContaining({ code: "trailing-comma" }),
    );
  });

  it("shows the position as text when there is nothing to jump to", () => {
    render(<StatusPanel run={failed} />);

    expect(screen.getByText(/Line 3, column 7/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows warnings and info next to the processing time", () => {
    const result = ok("", [
      { code: "a", message: "Duplicate key.", severity: "warning" },
      { code: "b", message: "Sorted.", severity: "info" },
    ]);
    render(<StatusPanel run={{ result, durationMs: 12.4 }} />);

    expect(screen.getByText("Warning:")).toBeInTheDocument();
    expect(screen.getByText("Info:")).toBeInTheDocument();
    expect(screen.getByText("Done in 12 ms")).toBeInTheDocument();
  });
});

it.each([
  [0.2, "Done in less than 1 ms"],
  [12.4, "Done in 12 ms"],
  [1530, "Done in 1.5 sec"],
])("shows %d ms as %j", (durationMs, text) => {
  render(<StatusPanel run={{ result: ok(""), durationMs }} />);

  expect(screen.getByText(text)).toBeInTheDocument();
});

it("timed returns the result with its duration", () => {
  const run = timed(() => ok(42));

  expect(run.result).toEqual(ok(42));
  expect(run.durationMs).toBeGreaterThanOrEqual(0);
});
