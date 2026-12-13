import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { fromWallTime, offsetAt, type WallTime } from "../index";
import { toWallTime } from "./zone";

const HOUR = 3_600_000;
const wall = (year: number, month: number, day: number, hour = 0, minute = 0): WallTime => ({
  year,
  month,
  day,
  hour,
  minute,
  second: 0,
});
const iso = (ms: number) => new Date(ms).toISOString();

describe("offsetAt", () => {
  it.each([
    ["UTC", "2026-07-01T00:00Z", 0],
    ["Europe/Berlin", "2026-01-01T00:00Z", 1],
    ["Europe/Berlin", "2026-07-01T00:00Z", 2],
    ["America/New_York", "2026-01-01T00:00Z", -5],
    ["Asia/Kolkata", "2026-01-01T00:00Z", 5.5],
    ["Pacific/Kiritimati", "2026-01-01T00:00Z", 14],
    // Local solar time: 53 minutes and 28 seconds ahead of UTC.
    ["Europe/Berlin", "1850-01-01T00:00Z", 3208 / 3600],
  ])("knows %s at %s", (timeZone, time, hours) => {
    expect(offsetAt(Date.parse(time), timeZone)).toBe(hours * HOUR);
  });

  it("works before the year 1", () => {
    const ms = Date.parse("-000043-03-15T12:00:00Z");
    expect(toWallTime(ms, "UTC")).toMatchObject({ year: -43, month: 3, day: 15, hour: 12 });
    expect(offsetAt(ms, "UTC")).toBe(0);
  });
});

describe("fromWallTime", () => {
  it.each([
    // The clocks go from 2:00 to 3:00 on 29 March 2026.
    ["Europe/Berlin", wall(2026, 3, 29, 1, 59), "2026-03-29T00:59:00.000Z", "normal"],
    ["Europe/Berlin", wall(2026, 3, 29, 2, 0), "2026-03-29T01:00:00.000Z", "skipped"],
    ["Europe/Berlin", wall(2026, 3, 29, 2, 30), "2026-03-29T01:30:00.000Z", "skipped"],
    ["Europe/Berlin", wall(2026, 3, 29, 3, 0), "2026-03-29T01:00:00.000Z", "normal"],
    // They go from 3:00 back to 2:00 on 25 October 2026.
    ["Europe/Berlin", wall(2026, 10, 25, 1, 59), "2026-10-24T23:59:00.000Z", "normal"],
    ["Europe/Berlin", wall(2026, 10, 25, 2, 0), "2026-10-25T00:00:00.000Z", "repeated"],
    ["Europe/Berlin", wall(2026, 10, 25, 2, 59), "2026-10-25T00:59:00.000Z", "repeated"],
    ["Europe/Berlin", wall(2026, 10, 25, 3, 0), "2026-10-25T02:00:00.000Z", "normal"],
    ["America/New_York", wall(2026, 3, 8, 2, 30), "2026-03-08T07:30:00.000Z", "skipped"],
    ["America/New_York", wall(2026, 11, 1, 1, 30), "2026-11-01T05:30:00.000Z", "repeated"],
    // Half an hour instead of a whole one.
    ["Australia/Lord_Howe", wall(2026, 4, 5, 1, 45), "2026-04-04T14:45:00.000Z", "repeated"],
    // Samoa moved across the date line and left out a whole day.
    ["Pacific/Apia", wall(2011, 12, 30, 12, 0), "2011-12-30T22:00:00.000Z", "skipped"],
  ])("finds the moment in %s for %o", (timeZone, time, expected, kind) => {
    const moment = fromWallTime(time, timeZone);
    expect([iso(moment.ms), moment.kind]).toEqual([expected, kind]);
  });

  it("reads back every moment", () => {
    const zones = ["Europe/Berlin", "America/St_Johns", "Australia/Lord_Howe", "Asia/Tokyo"];
    fc.assert(
      fc.property(
        fc.integer({ min: -2_000_000_000, max: 4_000_000_000 }),
        fc.constantFrom(...zones),
        (seconds, timeZone) => {
          const ms = seconds * 1000;
          const moment = fromWallTime(toWallTime(ms, timeZone), timeZone);
          expect(moment.kind).not.toBe("skipped");
          if (moment.kind === "normal") expect(moment.ms).toBe(ms);
          else expect(moment.ms).toBeLessThanOrEqual(ms);
        },
      ),
    );
  });
});
