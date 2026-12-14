import { describe, expect, it } from "vitest";

import { problemsOf } from "@devkit/core";

import { checkCronFields, type CronDialect, type CronFieldName, parseCron } from "../index";

function read(text: string, dialect: CronDialect = "unix") {
  const result = parseCron(text, dialect);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const values = (text: string, field: CronFieldName, dialect?: CronDialect) =>
  read(text, dialect).fields[field].values;

function failure(text: string, dialect: CronDialect = "unix") {
  const result = parseCron(text, dialect);
  if (result.ok) throw new Error(`"${text}" should have an error.`);
  return result.error;
}

const codes = (text: string, dialect: CronDialect = "unix") =>
  problemsOf(parseCron(text, dialect)).map((problem) => problem.code);

describe("Unix expressions", () => {
  it.each<[string, CronFieldName, number[]]>([
    ["5 * * * *", "minute", [5]],
    ["*/15 * * * *", "minute", [0, 15, 30, 45]],
    ["10-14 * * * *", "minute", [10, 11, 12, 13, 14]],
    ["10-30/10 * * * *", "minute", [10, 20, 30]],
    ["50/4 * * * *", "minute", [50, 54, 58]],
    ["30,5,5,10-12 * * * *", "minute", [5, 10, 11, 12, 30]],
    ["0 0 * jan,Mar-MAY *", "month", [1, 3, 4, 5]],
    ["0 0 * * mon-fri", "dayOfWeek", [1, 2, 3, 4, 5]],
    ["0 0 * * 7", "dayOfWeek", [0]],
    ["0 0 * * 5-7", "dayOfWeek", [0, 5, 6]],
    ["0 0 * * FRI-SUN", "dayOfWeek", [0, 5, 6]],
    ["0 0 * * 0-7", "dayOfWeek", [0, 1, 2, 3, 4, 5, 6]],
    ["0 0 * * */2", "dayOfWeek", [0, 2, 4, 6]],
  ])("reads %s", (text, field, expected) => {
    expect(values(text, field)).toEqual(expected);
  });

  it("has optional seconds", () => {
    expect(values("30 5 * * * *", "second")).toEqual([30]);
    expect(values("30 5 * * * *", "minute")).toEqual([5]);
    expect(values("5 * * * *", "second")).toEqual([0]);
  });

  it("ignores spaces and tabs around fields", () => {
    expect(read("  0\t9  * * 1 ").fields.hour).toMatchObject({ text: "9", values: [9] });
  });

  it.each([
    ["@hourly", "0 * * * *"],
    ["@daily", "0 0 * * *"],
    ["@Weekly", "0 0 * * 0"],
    ["@monthly", "0 0 1 * *"],
    ["@yearly", "0 0 1 1 *"],
  ])("reads the shortcut %s", (shortcut, fields) => {
    expect(read(shortcut)).toEqual(read(fields));
  });
});

describe("Quartz expressions", () => {
  it.each<[string, CronFieldName, number[]]>([
    ["0 0 12 ? * 1", "dayOfWeek", [0]],
    ["0 0 12 ? * MON-FRI", "dayOfWeek", [1, 2, 3, 4, 5]],
    ["0 0 12 ? * 2-6", "dayOfWeek", [1, 2, 3, 4, 5]],
    ["0 0 12 ? * FRI-MON", "dayOfWeek", [0, 1, 5, 6]],
    ["0 0 12 ? * L", "dayOfWeek", [6]],
    ["0 0 22-2 ? * *", "hour", [0, 1, 2, 22, 23]],
    ["0 0 12 1 NOV-FEB ?", "month", [1, 2, 11, 12]],
    ["0 /20 * * * ?", "minute", [0, 20, 40]],
    ["0 5/20 * * * ?", "minute", [5, 25, 45]],
    ["0 0 12 1 1 ? 2027-2030/2", "year", [2027, 2029]],
  ])("reads %s", (text, field, expected) => {
    expect(values(text, field, "quartz")).toEqual(expected);
    expect(codes(text, "quartz")).toEqual([]);
  });

  it.each([
    ["0 0 12 L * ?", "dayOfMonth", { kind: "last", offset: 0 }],
    ["0 0 12 L-3 * ?", "dayOfMonth", { kind: "last", offset: 3 }],
    ["0 0 12 LW * ?", "dayOfMonth", { kind: "lastNearestWeekday", offset: 0 }],
    ["0 0 12 L-3W * ?", "dayOfMonth", { kind: "lastNearestWeekday", offset: 3 }],
    ["0 0 12 15w * ?", "dayOfMonth", { kind: "nearestWeekday", day: 15 }],
    ["0 0 12 ? * 6L", "dayOfWeek", { kind: "lastWeekday", weekday: 5 }],
    ["0 0 12 ? * FRIL", "dayOfWeek", { kind: "lastWeekday", weekday: 5 }],
    ["0 0 12 ? * 6#3", "dayOfWeek", { kind: "nthWeekday", weekday: 5, nth: 3 }],
    ["0 0 12 ? * FRI#3", "dayOfWeek", { kind: "nthWeekday", weekday: 5, nth: 3 }],
    ["0 0 12 ? * *", "dayOfMonth", { kind: "unspecified" }],
  ] as const)("reads %s", (text, field, part) => {
    expect(read(text, "quartz").fields[field].parts).toEqual([part]);
  });
});

describe("errors", () => {
  it.each<[string, CronDialect, string, number]>([
    ["60 * * * *", "unix", "out-of-range", 1],
    ["0 24 * * *", "unix", "out-of-range", 3],
    ["0 0 0 * *", "unix", "out-of-range", 5],
    ["0 0 * 13 *", "unix", "out-of-range", 7],
    ["0 0 * * 8", "unix", "out-of-range", 9],
    ["0 0 * foo *", "unix", "invalid-value", 7],
    ["5,,6 * * * *", "unix", "invalid-value", 3],
    ["1- * * * *", "unix", "invalid-value", 3],
    ["-5 * * * *", "unix", "invalid-value", 1],
    ["5,*/0 * * * *", "unix", "invalid-step", 5],
    ["*/ * * * *", "unix", "invalid-step", 3],
    ["*/5/2 * * * *", "unix", "invalid-step", 3],
    ["30-10 * * * *", "unix", "reversed-range", 1],
    ["0 0 ? * 1", "unix", "quartz-only", 5],
    ["0 0 L * *", "unix", "quartz-only", 5],
    ["0 0 * * 5#2", "unix", "quartz-only", 9],
    ["0 0 12 ? * 0", "quartz", "out-of-range", 12],
    ["0 0 12 ? * 6#6", "quartz", "invalid-nth", 14],
    ["0 0 12 L-31 * ?", "quartz", "out-of-range", 8],
    ["0 0 12 32W * ?", "quartz", "out-of-range", 8],
    ["0 0 12 6L * ?", "quartz", "misplaced-character", 8],
    ["0 0 12 ? * 15W", "quartz", "misplaced-character", 12],
    ["0 L 12 ? * *", "quartz", "misplaced-character", 3],
    ["? 0 12 ? * *", "quartz", "misplaced-character", 1],
    ["0 0/60 * * * ?", "quartz", "step-too-large", 5],
    ["0 0 12 ? * 2,6#3", "quartz", "not-in-list", 14],
    ["0 0 12 1,? * *", "quartz", "not-in-list", 10],
    ["0 0 12 1 1 ? 2030-2027", "quartz", "reversed-range", 14],
    ["0 0 12 1 1 ? 1969", "quartz", "out-of-range", 14],
    ["0 0 12 * * *", "quartz", "both-days", 12],
    ["0 0 12 ? * ?", "quartz", "no-day", 12],
  ])("explains %s (%s)", (text, dialect, code, column) => {
    const error = failure(text, dialect);
    expect(error).toMatchObject({ code, line: 1, column, severity: "error" });
    expect(error.hint).toBeTruthy();
  });

  it("names the field", () => {
    expect(failure("0 24 * * *").message).toBe("24 is not an hour.");
    expect(failure("0 0 * * 8").message).toBe("8 is not a day of the week.");
  });

  it("suggests two ranges for a reversed one", () => {
    expect(failure("0 22-2 * * *").hint).toBe("Use two ranges: 22-23,0-2.");
    expect(failure("0 23-0 * * *").hint).toBe("Use two ranges: 23,0.");
  });

  it.each<[string, CronDialect, string]>([
    ["", "unix", "empty-input"],
    [" \n ", "quartz", "empty-input"],
    [`${"1,".repeat(600)}1 * * * *`, "unix", "too-large"],
    ["* * * *", "unix", "wrong-field-count"],
    ["* * * * * * *", "unix", "wrong-field-count"],
    ["0 9 * * 1", "quartz", "wrong-field-count"],
    ["@reboot", "unix", "no-schedule"],
    ["@often", "unix", "unknown-shortcut"],
    ["@constructor", "unix", "unknown-shortcut"],
    ["@daily backup.sh", "unix", "unknown-shortcut"],
    ["@daily", "quartz", "unix-only"],
  ])("rejects %j (%s)", (text, dialect, code) => {
    expect(failure(text, dialect)).toMatchObject({ code });
  });

  it("suggests the other dialect", () => {
    expect(failure("0 9 * * 1", "quartz").hint).toContain("Switch to Unix");
    expect(failure("0 0 9 ? * 1 2027").hint).toContain("Switch to Quartz");
  });
});

describe("checkCronFields", () => {
  it("reports the errors of all fields", () => {
    const result = checkCronFields("61 5 * 13 *", "unix");
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.map(({ name, start, end }) => [name, start, end])).toEqual([
      ["minute", 0, 2],
      ["hour", 3, 4],
      ["dayOfMonth", 5, 6],
      ["month", 7, 9],
      ["dayOfWeek", 10, 11],
    ]);
    expect(result.value.map((check) => problemsOf(check.result).map(({ code }) => code))).toEqual([
      ["out-of-range"],
      [],
      [],
      ["out-of-range"],
      [],
    ]);
  });
});

describe("warnings", () => {
  it.each<[string, CronDialect, string[]]>([
    ["0 0 13 * 5", "unix", ["either-day"]],
    ["0 0 */2 * 5", "unix", []],
    ["0 0 13 * */2", "unix", []],
    ["*/7 * * * *", "unix", ["uneven-step"]],
    ["*/90 * * * *", "unix", ["step-too-large"]],
    ["5/15 * * * *", "unix", ["start-with-step"]],
    ["0 0 30 2 *", "unix", ["never-runs"]],
    ["0 0 31 4,6 *", "unix", ["never-runs"]],
    ["0 0 29 2 *", "unix", []],
    // The weekday still matches.
    ["0 0 30 2 1", "unix", ["either-day"]],
    ["0 0 0 L-30 2 ?", "quartz", ["never-runs"]],
    ["0 0 0 30W 2 ?", "quartz", ["never-runs"]],
    ["0 0 0 1,L * ?", "quartz", ["new-in-quartz"]],
  ])("finds the problems of %s (%s)", (text, dialect, expected) => {
    expect(codes(text, dialect)).toEqual(expected);
  });
});
