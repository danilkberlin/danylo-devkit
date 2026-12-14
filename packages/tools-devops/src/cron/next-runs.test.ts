import { describe, expect, it } from "vitest";

import { toIso } from "@devkit/tools-utils";

import { type CronDialect, nextRuns, parseCron } from "../index";

interface Options {
  from: string;
  timeZone?: string;
  count?: number;
  dialect?: CronDialect;
}

function find(text: string, { from, timeZone = "UTC", count = 3, dialect = "unix" }: Options) {
  const result = parseCron(text, dialect);
  if (!result.ok) throw new Error(result.error.message);
  return nextRuns(result.value, { timeZone, from: Date.parse(from), count });
}

/** Local times with their offset, without seconds that are 0. */
const runs = (text: string, options: Options) =>
  find(text, options).map(({ ms, kind }) => {
    const time = toIso(BigInt(ms) * 1_000_000n, options.timeZone ?? "UTC").replace(
      /(T\d\d:\d\d):00/,
      "$1",
    );
    return kind === "normal" ? time : `${time} ${kind}`;
  });

describe("nextRuns", () => {
  it.each<[string, string, string[]]>([
    [
      "*/20 * * * *",
      "2026-12-14T09:20:00Z",
      ["2026-12-14T09:40Z", "2026-12-14T10:00Z", "2026-12-14T10:20Z"],
    ],
    [
      "0 9 * * 1-5",
      "2026-12-17T12:00:00Z",
      ["2026-12-18T09:00Z", "2026-12-21T09:00Z", "2026-12-22T09:00Z"],
    ],
    [
      "0 0 31 * *",
      "2026-12-31T00:00:00Z",
      ["2027-01-31T00:00Z", "2027-03-31T00:00Z", "2027-05-31T00:00Z"],
    ],
    [
      "0 0 29 2 *",
      "2026-01-01T00:00:00Z",
      ["2028-02-29T00:00Z", "2032-02-29T00:00Z", "2036-02-29T00:00Z"],
    ],
    // The 13th, and every Friday.
    [
      "0 0 13 * 5",
      "2026-12-10T00:00:00Z",
      ["2026-12-11T00:00Z", "2026-12-13T00:00Z", "2026-12-18T00:00Z"],
    ],
    // Uneven days that are Mondays.
    [
      "0 0 */2 * 1",
      "2026-12-01T00:00:00Z",
      ["2026-12-07T00:00Z", "2026-12-21T00:00Z", "2027-01-11T00:00Z"],
    ],
  ])("finds the runs of %s", (text, from, expected) => {
    expect(runs(text, { from })).toEqual(expected);
  });

  it.each<[string, string, string[]]>([
    ["0 0 12 L * ?", "2028-02-01T00:00:00Z", ["2028-02-29T12:00Z", "2028-03-31T12:00Z"]],
    ["0 0 12 L-30 * ?", "2026-01-02T00:00:00Z", ["2026-03-01T12:00Z", "2026-05-01T12:00Z"]],
    // 15 August 2026 is a Saturday, 15 November a Sunday.
    ["0 0 12 15W 8,11 ?", "2026-08-01T00:00:00Z", ["2026-08-14T12:00Z", "2026-11-16T12:00Z"]],
    // 1 August 2026 is a Saturday, and 31 May a Sunday: the month isn't left.
    ["0 0 12 1W 8 ?", "2026-07-30T00:00:00Z", ["2026-08-03T12:00Z", "2027-08-02T12:00Z"]],
    ["0 0 12 31W 4,5 ?", "2026-04-01T00:00:00Z", ["2026-05-29T12:00Z", "2027-05-31T12:00Z"]],
    ["0 0 12 LW * ?", "2026-05-01T00:00:00Z", ["2026-05-29T12:00Z", "2026-06-30T12:00Z"]],
    ["0 0 12 ? * 6L", "2026-12-01T00:00:00Z", ["2026-12-25T12:00Z", "2027-01-29T12:00Z"]],
    ["0 0 12 ? * 6#3", "2026-12-01T00:00:00Z", ["2026-12-18T12:00Z", "2027-01-15T12:00Z"]],
    ["0 0 12 ? * 6#5", "2026-11-01T00:00:00Z", ["2027-01-29T12:00Z", "2027-04-30T12:00Z"]],
    ["0 0 12 1,L * ?", "2026-12-01T12:00:00Z", ["2026-12-31T12:00Z", "2027-01-01T12:00Z"]],
  ])("finds the runs of %s for Quartz", (text, from, expected) => {
    expect(runs(text, { from, count: 2, dialect: "quartz" })).toEqual(expected);
  });

  it("has fewer runs when the expression ends", () => {
    const options = { from: "2026-12-14T00:00:00Z", dialect: "quartz" } as const;
    expect(runs("0 0 12 1 1 ? 2027-2028", options)).toHaveLength(2);
    expect(runs("0 0 12 1 1 ? 2020", options)).toEqual([]);
    expect(runs("0 0 12 1 1 ?", { ...options, from: "2098-06-01T00:00:00Z" })).toEqual([
      "2099-01-01T12:00Z",
    ]);
  });

  it("has no runs for a day that doesn't exist", () => {
    expect(runs("0 0 30 2 *", { from: "2026-01-01T00:00:00Z" })).toEqual([]);
  });

  it("finds a leap day on one weekday beyond 2100", () => {
    const found = runs("0 0 29 2 */7", { from: "2088-03-01T00:00:00Z", count: 1 });
    expect(found).toEqual(["2128-02-29T00:00Z"]);
  });

  it("starts after the given moment, also between two seconds", () => {
    const options = { from: "2026-12-14T09:00:00.500Z", count: 1 };
    expect(runs("* * * * * *", options)).toEqual(["2026-12-14T09:00:01Z"]);
  });

  it("uses the date of the time zone", () => {
    expect(
      runs("0 1 * * *", {
        from: "2026-12-14T15:30:00Z",
        timeZone: "Asia/Tokyo",
        count: 1,
      }),
    ).toEqual(["2026-12-15T01:00+09:00"]);
  });

  it("finds no runs when none are wanted", () => {
    expect(runs("* * * * *", { from: "2026-12-14T00:00:00Z", count: 0 })).toEqual([]);
  });

  it("throws on an unknown time zone", () => {
    expect(() => runs("* * * * *", { from: "2026-12-14", timeZone: "Mars/Base" })).toThrow(
      RangeError,
    );
  });
});

describe("when the clocks go forward", () => {
  // From 2:00 to 3:00 on 29 March 2026.
  const options = { from: "2026-03-28T12:00:00Z", timeZone: "Europe/Berlin" };

  it("runs a skipped cron job right after the change", () => {
    expect(runs("30 2 * * *", options)).toEqual([
      "2026-03-29T03:00+02:00 moved",
      "2026-03-30T02:30+02:00",
      "2026-03-31T02:30+02:00",
    ]);
  });

  it("lists several runs at the same moment once", () => {
    expect(runs("0,30 2,3 * * *", { ...options, count: 2 })).toEqual([
      "2026-03-29T03:00+02:00",
      "2026-03-29T03:30+02:00",
    ]);
  });

  it("follows the clock when the hours or minutes have a *", () => {
    const from = "2026-03-29T00:15:00Z";
    expect(runs("*/30 * * * *", { ...options, from })).toEqual([
      "2026-03-29T01:30+01:00",
      "2026-03-29T03:00+02:00",
      "2026-03-29T03:30+02:00",
    ]);
    expect(runs("0 */2 * * *", { ...options, from, count: 1 })).toEqual(["2026-03-29T04:00+02:00"]);
  });

  it("loses the run in Quartz", () => {
    expect(runs("0 30 2 * * ?", { ...options, dialect: "quartz", count: 2 })).toEqual([
      "2026-03-30T02:30+02:00",
      "2026-03-31T02:30+02:00",
    ]);
  });

  it("works when midnight is skipped", () => {
    // Beirut goes from 0:00 to 1:00 on 29 March 2026.
    expect(
      runs("0 0 * * *", { from: "2026-03-28T12:00:00Z", timeZone: "Asia/Beirut", count: 2 }),
    ).toEqual(["2026-03-29T01:00+03:00 moved", "2026-03-30T00:00+03:00"]);
  });

  it("leaves out a whole skipped day", () => {
    expect(
      runs("0 12 * * *", { from: "2011-12-29T00:00:00Z", timeZone: "Pacific/Apia", count: 2 }),
    ).toEqual(["2011-12-29T12:00-10:00", "2011-12-31T12:00+14:00"]);
  });
});

describe("when the clocks go back", () => {
  // From 3:00 to 2:00 on 25 October 2026.
  const options = { from: "2026-10-24T12:00:00Z", timeZone: "Europe/Berlin" };

  it("runs a cron job once", () => {
    expect(runs("30 2 * * *", { ...options, count: 2 })).toEqual([
      "2026-10-25T02:30+02:00 repeated",
      "2026-10-26T02:30+01:00",
    ]);
  });

  it("doesn't run it again when it starts between the two times", () => {
    expect(runs("30 2 * * *", { ...options, from: "2026-10-25T00:45:00Z", count: 1 })).toEqual([
      "2026-10-26T02:30+01:00",
    ]);
  });

  it("follows the clock when the hours or minutes have a *", () => {
    const from = "2026-10-24T23:45:00Z";
    expect(runs("*/30 * * * *", { ...options, from, count: 5 })).toEqual([
      "2026-10-25T02:00+02:00 repeated",
      "2026-10-25T02:30+02:00 repeated",
      "2026-10-25T02:00+01:00 repeated",
      "2026-10-25T02:30+01:00 repeated",
      "2026-10-25T03:00+01:00",
    ]);
  });

  it("uses the second time in Quartz", () => {
    const quartz = { ...options, dialect: "quartz", count: 2 } as const;
    expect(runs("0 30 2 * * ?", quartz)).toEqual([
      "2026-10-25T02:30+01:00 repeated",
      "2026-10-26T02:30+01:00",
    ]);
    expect(runs("0 30 * * * ?", { ...quartz, from: "2026-10-24T23:15:00Z" })).toEqual([
      "2026-10-25T01:30+02:00",
      "2026-10-25T02:30+01:00 repeated",
    ]);
  });

  it("stays sorted when the clocks go back over midnight", () => {
    // Beirut goes from 0:00 back to 23:00 on 24 October 2026.
    expect(
      runs("30 * * * *", { from: "2026-10-24T20:00:00Z", timeZone: "Asia/Beirut", count: 3 }),
    ).toEqual([
      "2026-10-24T23:30+03:00 repeated",
      "2026-10-24T23:30+02:00 repeated",
      "2026-10-25T00:30+02:00",
    ]);
  });

  it("handles changes of half an hour", () => {
    // Lord Howe Island goes from 2:00 back to 1:30 on 5 April 2026.
    expect(
      runs("45 * * * *", { from: "2026-04-04T14:00:00Z", timeZone: "Australia/Lord_Howe" }),
    ).toEqual([
      "2026-04-05T01:45+11:00 repeated",
      "2026-04-05T01:45+10:30 repeated",
      "2026-04-05T02:45+10:30",
    ]);
  });
});

describe("compared with a clock", () => {
  const zones = [
    "Europe/Berlin",
    "America/New_York",
    "America/St_Johns",
    "Australia/Lord_Howe",
    "Asia/Beirut",
    "America/Havana",
  ];
  const expressions = ["*/7 * * * *", "15,45 */3 * * *", "* 0-3 * * 0,6", "*/10 23 */2 * *"];

  /** The minutes of three days at which the clock on the wall shows a matching time. */
  function scan(text: string, timeZone: string, start: number): number[] {
    const result = parseCron(text, "unix");
    if (!result.ok) throw new Error(result.error.message);
    const { minute, hour, dayOfMonth, dayOfWeek } = result.value.fields;
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      weekday: "short",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    });
    const found: number[] = [];
    for (let ms = start + 60_000; ms <= start + 3 * 86_400_000; ms += 60_000) {
      const parts = Object.fromEntries(
        clock.formatToParts(ms).map(({ type, value }) => [type, value]),
      );
      const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
        parts.weekday ?? "",
      );
      if (
        minute.values.includes(Number(parts.minute)) &&
        hour.values.includes(Number(parts.hour)) &&
        dayOfMonth.values.includes(Number(parts.day)) &&
        dayOfWeek.values.includes(weekday)
      ) {
        found.push(ms);
      }
    }
    return found;
  }

  it.each(zones)("finds the same runs in %s when the clocks change", (timeZone) => {
    const changes = [
      "2026-03-07",
      "2026-03-28",
      "2026-04-04",
      "2026-10-03",
      "2026-10-24",
      "2026-10-31",
    ];
    for (const from of changes) {
      for (const text of expressions) {
        const expected = scan(text, timeZone, Date.parse(from));
        const found = find(text, { from, timeZone, count: expected.length });
        expect(found.map(({ ms }) => ms)).toEqual(expected);
      }
    }
  });
});
