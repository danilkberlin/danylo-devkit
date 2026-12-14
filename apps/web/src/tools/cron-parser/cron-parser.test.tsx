import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { render } from "@/test/render";

import CronParser from "./cron-parser";
import { settingsStore } from "./settings";

const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Cron expression" });
const enter = (text: string) => fireEvent.change(input(), { target: { value: text } });
const description = () => screen.getByTestId("description");
const list = (name: string) => screen.getByRole("combobox", { name });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const openField = (name: string) => userEvent.click(screen.getByRole("tab", { name }));
const runs = () =>
  within(screen.getByRole("list", { name: "Next runs" }))
    .getAllByRole("listitem")
    .map((item) => item.querySelector("time")?.dateTime);

async function choose(name: string, option: string) {
  await userEvent.click(list(name));
  await userEvent.click(screen.getByRole("option", { name: option }));
}

beforeEach(() => {
  settingsStore.set({ dialect: "unix", timeZone: "UTC", count: 5 });
});

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe("Cron Expression Parser", () => {
  it("describes an expression", () => {
    render(<CronParser />);
    enter("0 9 * * 1-5");
    expect(description()).toHaveTextContent("At 09:00, Monday to Friday");
    expect(runs()).toHaveLength(5);
  });

  it("shows changes of the text in the builder", async () => {
    render(<CronParser />);
    enter("*/15 9-17 * * 1,3");
    expect(list("When it runs")).toHaveTextContent("At regular intervals");
    expect(list("Every")).toHaveTextContent("15 minutes");

    await openField("Hour");
    expect(list("From")).toHaveTextContent("9");
    expect(list("To")).toHaveTextContent("17");

    await openField("Weekday");
    expect(screen.getByRole("button", { name: "Wed" })).toHaveAttribute("aria-pressed", "true");
    enter("*/15 9-17 * * 2");
    expect(screen.getByRole("button", { name: "Wed" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Tue" })).toHaveAttribute("aria-pressed", "true");
  });

  it("writes changes of the builder into the text", async () => {
    render(<CronParser />);
    await choose("When it runs", "At chosen values");
    expect(input()).toHaveValue("0 * * * *");
    await press("30");
    expect(input()).toHaveValue("0,30 * * * *");

    await openField("Hour");
    await choose("When it runs", "In a range");
    expect(input()).toHaveValue("0,30 9-17 * * *");
    await choose("To", "8");
    expect(input()).toHaveValue("0,30 8-8 * * *");

    await openField("Second");
    await choose("When it runs", "At regular intervals");
    expect(input()).toHaveValue("*/5 0,30 8-8 * * *");
  });

  it("builds days that only Quartz has", async () => {
    settingsStore.set({ dialect: "quartz" });
    render(<CronParser />);
    enter("0 0 9 * * ?");
    await openField("Weekday");
    expect(screen.getByText(/^Quartz needs \?/)).toBeInTheDocument();
    await choose("When it runs", "First, second, … of the month");
    await choose("Which one", "2nd");
    expect(input()).toHaveValue("0 0 9 ? * MON#2");
    expect(description()).toHaveTextContent("At 09:00, on the second Monday of the month");

    await openField("Day");
    await choose("When it runs", "Last day of the month");
    expect(input()).toHaveValue("0 0 9 L * ?");
  });

  it("opens the field with the cursor", async () => {
    render(<CronParser />);
    enter("0 9 * * 1-5");
    await userEvent.click(input());
    expect(screen.getByRole("tab", { name: "Weekday" })).toHaveAttribute("aria-selected", "true");
  });

  it("explains a mistake in its field, where the builder repairs it", async () => {
    render(<CronParser />);
    enter("0 25 * * *");
    expect(input()).toBeInvalid();
    expect(screen.getByRole("status")).toHaveTextContent("25 is not an hour.");
    await openField("Hour");
    expect(
      within(screen.getByRole("tabpanel", { name: "Hour" })).getByText(/25 is not/),
    ).toBeVisible();
    await choose("When it runs", "Every hour");
    expect(input()).toHaveValue("0 * * * *");
    expect(input()).not.toBeInvalid();
  });

  it("starts over when the number of fields is wrong", async () => {
    render(<CronParser />);
    enter("0 9");
    expect(screen.queryByRole("tab", { name: "Hour" })).not.toBeInTheDocument();
    await press("Start with every minute");
    expect(input()).toHaveValue("* * * * *");
    expect(screen.getByRole("tab", { name: "Hour" })).toBeInTheDocument();
  });

  it("translates common schedules into the other dialect, but no other text", async () => {
    render(<CronParser />);
    await choose("Common schedules", "Monday to Friday at 09:00");
    expect(input()).toHaveValue("0 9 * * 1-5");
    await choose("Dialect", "Quartz");
    expect(input()).toHaveValue("0 0 9 ? * MON-FRI");
    expect(list("Common schedules")).toHaveTextContent("Monday to Friday at 09:00");

    enter("0 0 9 ? * 2");
    await choose("Dialect", "Unix cron");
    expect(input()).toHaveValue("0 0 9 ? * 2");
    expect(screen.getByRole("status")).toHaveTextContent("“?” only works in Quartz.");
  });

  it("clears everything", async () => {
    render(<CronParser />);
    await press("Load sample");
    expect(input()).toHaveValue("*/15 9-17 * * 1-5");
    await press("Reset");
    expect(input()).toHaveValue("");
    expect(screen.getByText("The next runs appear here.")).toBeInTheDocument();
  });
});

describe("next runs", () => {
  it("move on when a run is over", () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 14, 8, 59, 30) });
    render(<CronParser />);
    enter("0 * * * *");
    expect(runs()[0]).toBe("2026-12-14T09:00:00Z");
    expect(screen.getByText("in 30 seconds")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(31_000);
    });
    expect(runs()[0]).toBe("2026-12-14T10:00:00Z");
  });

  it("use the time zone and the number of the settings", () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 2, 28, 12) });
    settingsStore.set({ timeZone: "Europe/Berlin", count: 10 });
    render(<CronParser />);
    enter("30 2 * * *");
    expect(runs()).toHaveLength(10);
    // The clocks skip 02:30 on this day.
    expect(runs()[0]).toBe("2026-03-29T03:00:00+02:00");
    expect(screen.getByText("Clock change")).toBeInTheDocument();
  });

  it("can be none", () => {
    render(<CronParser />);
    enter("0 0 30 2 *");
    expect(screen.getByText("There are no more runs.")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("It never runs");
  });
});
