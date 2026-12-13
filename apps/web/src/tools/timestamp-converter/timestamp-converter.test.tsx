import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { render } from "@/test/render";

import { settingsStore } from "./settings";
import TimestampConverter from "./timestamp-converter";

const input = () => screen.getByRole("textbox", { name: "Unix time or date" });
const picker = () => screen.getByLabelText<HTMLInputElement>("Or choose a date and time");
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const enter = (text: string) => fireEvent.change(input(), { target: { value: text } });

/** The value shown under a label in the result. */
function result(label: string): string | null | undefined {
  const row = screen.getByText(label, { selector: "dt" }).parentElement;
  return row && within(row).getAllByRole("definition")[0]?.textContent;
}

async function choose(select: string, option: string) {
  await userEvent.click(screen.getByRole("combobox", { name: select }));
  await userEvent.click(screen.getByRole("option", { name: option }));
}

beforeEach(() => {
  settingsStore.set({ timeZone: "Europe/Berlin" });
  render(<TimestampConverter />);
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe("Timestamp Converter", () => {
  it("shows the sample in every format", async () => {
    await press("Load sample");
    expect(result("Read as")).toBe("Unix time in milliseconds");
    expect(result("ISO 8601, Europe/Berlin")).toBe("2023-11-14T23:13:20.123+01:00");
    expect(result("ISO 8601, UTC")).toBe("2023-11-14T22:13:20.123Z");
    expect(result("RFC 2822")).toBe("Tue, 14 Nov 2023 23:13:20 +0100");
    expect(result("Unix time, seconds")).toBe("1700000000");
    expect(result("Unix time, nanoseconds")).toBe("1700000000123000000");
    expect(picker()).toHaveValue("2023-11-14T23:13:20");
  });

  it("uses another unit on request", async () => {
    enter("1700000000");
    await choose("Unit of numbers", "Milliseconds");
    expect(result("ISO 8601, UTC")).toBe("1970-01-20T16:13:20Z");
  });

  it("turns a picked date into a timestamp in the chosen time zone", () => {
    fireEvent.change(picker(), { target: { value: "2026-07-01T12:00" } });
    expect(result("Unix time, seconds")).toBe("1782900000");
    expect(screen.getByText(/It is read as Europe\/Berlin\./)).toBeInTheDocument();

    // The list of all time zones is slow in jsdom, so the e2e tests choose from it.
    act(() => {
      settingsStore.set({ timeZone: "UTC" });
    });
    expect(result("Unix time, seconds")).toBe("1782907200");
    expect(screen.queryByText("ISO 8601, Europe/Berlin")).not.toBeInTheDocument();
  });

  it("explains times around the change of the clocks", () => {
    enter("2026-03-29T02:30");
    expect(screen.getByText(/doesn't exist in Europe\/Berlin/)).toBeInTheDocument();
    expect(result("ISO 8601, Europe/Berlin")).toBe("2026-03-29T03:30:00+02:00");
    enter("2026-10-25T02:30");
    expect(screen.getByText(/happens twice in Europe\/Berlin/)).toBeInTheDocument();
  });

  it("explains a mistake, and clears everything", async () => {
    enter("2026-02-29");
    expect(screen.getByRole("status")).toHaveTextContent("February 2026 has 28 days, not 29.");
    expect(input()).toBeInvalid();
    expect(picker()).toHaveValue("");

    await press("Reset");
    expect(input()).toHaveValue("");
    expect(input()).not.toBeInvalid();
    expect(screen.getByText("The time in other formats appears here.")).toBeInTheDocument();
  });
});

it("shows the current time and how long ago a time was", () => {
  vi.useFakeTimers({ now: 1_700_000_000_000 });
  // A second one: the clock of the first has started already.
  const { container } = render(<TimestampConverter />);
  const tool = within(container);
  expect(tool.getByTestId("current-time")).toHaveTextContent("1700000000");
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  expect(tool.getByTestId("current-time")).toHaveTextContent("1700000060");

  fireEvent.click(tool.getByRole("button", { name: "Use current time" }));
  expect(tool.getByRole("textbox", { name: "Unix time or date" })).toHaveValue("1700000060");
  act(() => {
    vi.advanceTimersByTime(120_000);
  });
  expect(tool.getByText("2 minutes ago")).toBeInTheDocument();
});
