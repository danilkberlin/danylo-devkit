import { describe, expect, it } from "vitest";

import type { CronDialect, CronFieldName } from "./fields";
import { parseCron } from "./parse";
import { cronFieldLimits, setCronField, writeCronField } from "./write";

function rewrite(text: string, name: CronFieldName, dialect: CronDialect): string {
  const result = parseCron(text, dialect);
  if (!result.ok) throw new Error(result.error.message);
  return writeCronField(result.value.fields[name].parts, name, dialect);
}

describe("writeCronField", () => {
  it.each(["*", "*/15", "5", "0,30", "10-40", "10-40/5", "0-10,30"])("keeps %s", (minute) => {
    expect(rewrite(`${minute} * * * *`, "minute", "unix")).toBe(minute);
  });

  it.each([
    ["MON-FRI", "1-5"],
    ["5-7", "5-7"],
    ["fri-sun", "5-7"],
    ["0-7", "0-6"],
    ["7", "0"],
    ["sun,wed", "0,3"],
  ])("writes the weekdays %s as numbers of cron", (weekday, expected) => {
    expect(rewrite(`0 9 * * ${weekday}`, "dayOfWeek", "unix")).toBe(expected);
  });

  it.each([
    ["2-6", "MON-FRI"],
    ["FRI-MON", "FRI-MON"],
    ["6L", "FRIL"],
    ["2#1", "MON#1"],
    ["L", "SAT"],
    ["?", "?"],
  ])("writes the weekdays %s with names for Quartz", (weekday, expected) => {
    const day = weekday === "?" ? "*" : "?";
    expect(rewrite(`0 0 9 ${day} * ${weekday}`, "dayOfWeek", "quartz")).toBe(expected);
  });

  it.each(["L", "L-3", "LW", "L-3W", "15W", "1,L"])("keeps the day %s", (day) => {
    expect(rewrite(`0 0 9 ${day} * ?`, "dayOfMonth", "quartz")).toBe(day);
  });

  it("writes the end of a start with a step", () => {
    expect(rewrite("5/20 * * * *", "minute", "unix")).toBe("5-59/20");
  });
});

describe("setCronField", () => {
  it("changes one field and keeps the others", () => {
    expect(setCronField(" 0  9 * jan MON ", "hour", "*/2", "unix")).toBe("0 */2 * jan MON");
  });

  it("starts with every minute", () => {
    expect(setCronField("", "hour", "9", "unix")).toBe("* 9 * * *");
    expect(setCronField(" ", "hour", "9", "quartz")).toBe("0 * 9 * * ?");
  });

  it("keeps and repairs fields with errors", () => {
    expect(setCronField("61 25 * * *", "minute", "5", "unix")).toBe("5 25 * * *");
  });

  it("writes shortcuts out", () => {
    expect(setCronField("@daily", "hour", "6", "unix")).toBe("0 6 * * *");
  });

  it("adds seconds and years only when they say something", () => {
    expect(setCronField("0 9 * * *", "second", "30", "unix")).toBe("30 0 9 * * *");
    expect(setCronField("30 0 9 * * *", "second", "0", "unix")).toBe("0 9 * * *");
    expect(setCronField("0 0 9 * * *", "hour", "8", "unix")).toBe("0 0 8 * * *");
    expect(setCronField("5 0 9 * * ?", "second", "0", "quartz")).toBe("0 0 9 * * ?");
    expect(setCronField("0 0 9 * * ?", "year", "2030", "quartz")).toBe("0 0 9 * * ? 2030");
    expect(setCronField("0 0 9 * * ? 2030", "year", "*", "quartz")).toBe("0 0 9 * * ?");
  });

  it("keeps one open field for days in Quartz", () => {
    expect(setCronField("0 0 9 * * ?", "dayOfWeek", "MON", "quartz")).toBe("0 0 9 ? * MON");
    expect(setCronField("0 0 9 ? * MON", "dayOfMonth", "L", "quartz")).toBe("0 0 9 L * ?");
    expect(setCronField("0 0 9 ? * MON", "dayOfWeek", "?", "quartz")).toBe("0 0 9 * * ?");
    expect(setCronField("0 0 9 5 * MON", "dayOfWeek", "?", "quartz")).toBe("0 0 9 5 * ?");
  });

  it("gives up on text without the right number of fields", () => {
    expect(setCronField("0 9", "hour", "8", "unix")).toBeNull();
    expect(setCronField("@reboot", "hour", "8", "unix")).toBeNull();
  });
});

it("cronFieldLimits gives the numbers of the model", () => {
  expect(cronFieldLimits("dayOfWeek")).toEqual({ min: 0, max: 6 });
  expect(cronFieldLimits("month")).toEqual({ min: 1, max: 12 });
});
