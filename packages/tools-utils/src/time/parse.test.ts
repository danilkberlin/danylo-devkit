import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { parseTime, type ParseTimeOptions, toIso, toRfc2822 } from "../index";

const berlin: ParseTimeOptions = { timeZone: "Europe/Berlin" };

function read(text: string, options: ParseTimeOptions = berlin) {
  const result = parseTime(text, options);
  if (!result.ok) throw new Error(result.error.message);
  return {
    time: toIso(result.value.ns, "UTC"),
    format: result.value.format,
    notes: result.warnings.map(({ code }) => code),
  };
}

describe("Unix time", () => {
  it.each([
    ["0", "1970-01-01T00:00:00Z", "s"],
    ["1700000000", "2023-11-14T22:13:20Z", "s"],
    ["1700000000123", "2023-11-14T22:13:20.123Z", "ms"],
    ["1700000000123456", "2023-11-14T22:13:20.123456Z", "us"],
    ["1700000000123456789", "2023-11-14T22:13:20.123456789Z", "ns"],
    // The last and the first number of each unit.
    ["99999999999", "5138-11-16T09:46:39Z", "s"],
    ["100000000000", "1973-03-03T09:46:40Z", "ms"],
    ["99999999999999", "5138-11-16T09:46:39.999Z", "ms"],
    ["100000000000000", "1973-03-03T09:46:40Z", "us"],
    ["99999999999999999", "5138-11-16T09:46:39.999999Z", "us"],
    ["100000000000000000", "1973-03-03T09:46:40Z", "ns"],
    ["-1", "1969-12-31T23:59:59Z", "s"],
    ["-99999999999", "-001199-02-15T14:13:21Z", "s"],
    ["-100000000000", "1966-10-31T14:13:20Z", "ms"],
    ["1700000000.5", "2023-11-14T22:13:20.5Z", "s"],
    ["-0.5", "1969-12-31T23:59:59.5Z", "s"],
    ["1700000000123.4567899", "2023-11-14T22:13:20.123456789Z", "ms"],
    [" +1700000000\n", "2023-11-14T22:13:20Z", "s"],
  ])("recognizes the unit of %j", (text, time, format) => {
    expect(read(text)).toEqual({ time, format, notes: [] });
  });

  it("uses the chosen unit", () => {
    expect(read("1700000000", { ...berlin, unit: "ms" })).toMatchObject({
      time: "1970-01-20T16:13:20Z",
      format: "ms",
    });
    expect(read("1700000000.9", { ...berlin, unit: "ns" }).time).toBe("1970-01-01T00:00:01.7Z");
  });
});

describe("ISO 8601", () => {
  it.each([
    ["2026-12-13T15:04:05Z", "2026-12-13T15:04:05Z"],
    ["2026-12-13t15:04:05z", "2026-12-13T15:04:05Z"],
    ["2026-12-13 15:04:05.123456789+01:00", "2026-12-13T14:04:05.123456789Z"],
    ["2026-12-13T15:04:05,5-0330", "2026-12-13T18:34:05.5Z"],
    ["2026-12-13T15:04+01", "2026-12-13T14:04:00Z"],
    ["20261213T150405Z", "2026-12-13T15:04:05Z"],
    ["2026-12-31T24:00:00Z", "2027-01-01T00:00:00Z"],
    ["2024-02-29T00:00:00Z", "2024-02-29T00:00:00Z"],
    ["-000043-03-15T00:00:00Z", "-000043-03-15T00:00:00Z"],
    ["0033-04-03T00:00:00Z", "0033-04-03T00:00:00Z"],
  ])("reads %s", (text, time) => {
    expect(read(text)).toEqual({ time, format: "iso", notes: [] });
  });

  it.each([
    ["2026-12-13", "2026-12-12T23:00:00Z", "no-time-zone"],
    ["2026-07-13T15:04", "2026-07-13T13:04:00Z", "no-time-zone"],
    ["2026-03-29T02:30", "2026-03-29T01:30:00Z", "skipped-time"],
    ["2026-10-25T02:30", "2026-10-25T00:30:00Z", "repeated-time"],
  ])("reads %s in the chosen time zone", (text, time, note) => {
    expect(read(text)).toEqual({ time, format: "iso", notes: [note] });
  });

  it("an offset chooses between the two times when the clocks go back", () => {
    expect(read("2026-10-25T02:30+02:00").time).toBe("2026-10-25T00:30:00Z");
    expect(read("2026-10-25T02:30+01:00").time).toBe("2026-10-25T01:30:00Z");
  });
});

describe("RFC 2822", () => {
  it.each([
    // Examples of the RFC, appendix A.
    ["Fri, 21 Nov 1997 09:55:06 -0600", "1997-11-21T15:55:06Z"],
    ["Tue, 1 Jul 2003 10:52:37 +0200", "2003-07-01T08:52:37Z"],
    ["21 Nov 97 09:55:06 GMT", "1997-11-21T09:55:06Z"],
    ["Thu, 13 Feb 1969 23:32 -0330 (Newfoundland Time)", "1969-02-14T03:02:00Z"],
    ["sun, 13 dec 2026 15:04:05 pst", "2026-12-13T23:04:05Z"],
    ["1 Jan 49 00:00 UT", "2049-01-01T00:00:00Z"],
  ])("reads %s", (text, time) => {
    expect(read(text)).toEqual({ time, format: "rfc2822", notes: [] });
  });

  it("reads a comment without a zone", () => {
    expect(read("13 Dec 2026 15:04 (local)").format).toBe("rfc2822");
  });

  it("is fast on a long run of spaces", () => {
    const text = `13 Dec 2026 10:00${" ".repeat(100_000)}!`;
    const start = performance.now();
    expect(parseTime(text, berlin).ok).toBe(false);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("notices a wrong weekday and a missing zone", () => {
    expect(read("Mon, 13 Dec 2026 15:04:05 GMT").notes).toEqual(["wrong-weekday"]);
    expect(read("13 Dec 2026 15:04:05")).toMatchObject({
      time: "2026-12-13T14:04:05Z",
      notes: ["no-time-zone"],
    });
  });
});

describe("mistakes", () => {
  it.each([
    ["2026-02-29", "invalid-date", "February 2026 has 28 days, not 29."],
    ["2026-04-00", "invalid-date", "April 2026 has 30 days, not 0."],
    ["2026-13-01", "invalid-date", "There is no month 13."],
    ["2026-12-13T25:00", "invalid-date", "There is no hour 25."],
    ["2026-12-13T24:01", "invalid-date", "There is no hour 24."],
    ["2026-12-13T10:60", "invalid-date", "There is no minute 60."],
    ["2016-12-31T23:59:60Z", "invalid-date", "There is no second 60 in Unix time."],
    ["31 Nov 2026 10:00 GMT", "invalid-date", "November 2026 has 30 days, not 31."],
    ["13 Dec 2026 10:00 CET", "unknown-zone", "“CET” is not a time zone of RFC 2822."],
    ["99999999999999999999999", "out-of-range", "This time is too far away."],
    ["-99999999999999999999999", "out-of-range", "This time is too far away."],
    ["+999999-01-01", "out-of-range", "This time is too far away."],
    ["-999999-01-01T00:00Z", "out-of-range", "This time is too far away."],
    ["tomorrow", "unknown-format", "This is not a time in a known format."],
    ["13 Foo 2026 10:00", "unknown-format", "This is not a time in a known format."],
    ["12/13/2026", "unknown-format", "This is not a time in a known format."],
    ["", "unknown-format", "This is not a time in a known format."],
  ])("explains %j", (text, code, message) => {
    expect(parseTime(text, berlin)).toMatchObject({ ok: false, error: { code, message } });
  });
});

it("reads back what it writes", () => {
  const zones = ["UTC", "Europe/Berlin", "America/St_Johns", "Asia/Kolkata"];
  const max = 4_000_000_000_000_000_000n;
  fc.assert(
    fc.property(fc.bigInt({ min: 0n, max }), fc.constantFrom(...zones), (ns, timeZone) => {
      expect(parseTime(toIso(ns, timeZone), berlin)).toMatchObject({ value: { ns }, warnings: [] });
      expect(parseTime(toRfc2822(ns, timeZone), berlin)).toMatchObject({
        value: { ns: ns - (ns % 1_000_000_000n) },
        warnings: [],
      });
    }),
  );
});
