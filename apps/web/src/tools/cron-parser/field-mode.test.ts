import { describe, expect, it } from "vitest";

import {
  CRON_DIALECTS,
  CRON_FIELDS,
  type CronDialect,
  type CronExpression,
  type CronPart,
  parseCron,
  setCronField,
  writeCronField,
} from "@devkit/tools-devops";

import { modeOf, modesOf, moveRange, startMode, toggleValue } from "./field-mode";
import { findPreset, PRESET_NAMES, PRESETS } from "./presets";

function parse(text: string, dialect: CronDialect): CronExpression {
  const result = parseCron(text, dialect);
  if (!result.ok) throw new Error(`${text}: ${result.error.message}`);
  return result.value;
}

describe("field modes", () => {
  const choices = CRON_DIALECTS.flatMap((dialect) =>
    CRON_FIELDS.filter((name) => dialect === "quartz" || name !== "year").flatMap((name) =>
      modesOf(name, dialect).map((mode) => ({ dialect, name, mode })),
    ),
  );

  it.each(choices)("$mode for $name stays chosen in $dialect", ({ dialect, name, mode }) => {
    if (mode === "custom") throw new Error("This mode can't be chosen.");
    const value = writeCronField(startMode(mode, name, [], 2026), name, dialect);
    const text = setCronField("", name, value, dialect) ?? "";
    expect(modeOf(parse(text, dialect).fields[name])).toBe(mode);
  });

  it.each([
    ["1-5,10", "values"],
    ["1,L", "custom"],
    ["5/10", "range"],
  ])("shows the days %s as %s", (day, mode) => {
    expect(modeOf(parse(`0 0 0 ${day} * ?`, "quartz").fields.dayOfMonth)).toBe(mode);
  });

  it("starts a list with the values of before", () => {
    const list = (values: number[]) => startMode("values", "hour", values, 2026);
    expect(list([1, 2])).toEqual([
      { kind: "value", value: 1 },
      { kind: "value", value: 2 },
    ]);
    expect(list(Array.from({ length: 24 }, (_, hour) => hour))).toEqual([
      { kind: "value", value: 9 },
    ]);
  });
});

describe("moveRange", () => {
  const range = { kind: "range", from: 9, to: 17, step: 1 } as const;

  it("moves the other end along", () => {
    expect(moveRange(range, { from: 20 }, "hour", "unix")).toMatchObject({ from: 20, to: 20 });
    expect(moveRange(range, { to: 5 }, "hour", "unix")).toMatchObject({ from: 5, to: 5 });
    expect(moveRange(range, { to: 12 }, "hour", "unix")).toMatchObject({ from: 9, to: 12 });
  });

  it("goes past the end where that works", () => {
    expect(moveRange(range, { to: 5 }, "hour", "quartz")).toMatchObject({ from: 9, to: 5 });
    const days: Extract<CronPart, { kind: "range" }> = { ...range, from: 1, to: 5 };
    expect(moveRange(days, { to: 0 }, "dayOfWeek", "unix")).toMatchObject({ from: 1, to: 0 });
  });
});

it("toggleValue keeps the order and the last value", () => {
  const values = (parts: CronPart[]) => parts.map((part) => part.kind === "value" && part.value);
  expect(values(toggleValue([10, 30], 20))).toEqual([10, 20, 30]);
  expect(values(toggleValue([10, 30], 10))).toEqual([30]);
  expect(values(toggleValue([10], 10))).toEqual([10]);
});

describe("presets", () => {
  const all = PRESET_NAMES.flatMap((name) => CRON_DIALECTS.map((dialect) => ({ name, dialect })));

  it.each(all)("$name works in $dialect", ({ name, dialect }) => {
    expect(parseCron(PRESETS[name][dialect], dialect)).toMatchObject({ ok: true, warnings: [] });
    expect(findPreset(`  ${PRESETS[name][dialect].replaceAll(" ", "  ")}`, dialect)).toBe(name);
  });

  it("finds none for other expressions", () => {
    expect(findPreset("1 2 3 4 5", "unix")).toBeUndefined();
  });
});
