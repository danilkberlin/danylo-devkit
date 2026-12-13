import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { toIso, toLocalIso, toRfc2822, toUnix } from "../index";

const at = (iso: string, nanoseconds = 0n) => BigInt(Date.parse(iso)) * 1_000_000n + nanoseconds;
const time = at("2026-12-13T14:04:05Z");

describe("formatting times", () => {
  it("writes Unix time in every unit", () => {
    const ns = 1_700_000_000_123_456_789n;
    expect(toUnix(ns, "s")).toBe("1700000000");
    expect(toUnix(ns, "ms")).toBe("1700000000123");
    expect(toUnix(ns, "us")).toBe("1700000000123456");
    expect(toUnix(ns, "ns")).toBe("1700000000123456789");
  });

  it("rounds down before 1970", () => {
    expect(toUnix(-1n, "s")).toBe("-1");
    expect(toUnix(-1_000_000_000n, "s")).toBe("-1");
    expect(toIso(-1n, "UTC")).toBe("1969-12-31T23:59:59.999999999Z");
  });

  it("writes ISO 8601 in a time zone", () => {
    expect(toIso(time, "UTC")).toBe("2026-12-13T14:04:05Z");
    expect(toIso(time, "Europe/Berlin")).toBe("2026-12-13T15:04:05+01:00");
    expect(toIso(time, "America/St_Johns")).toBe("2026-12-13T10:34:05-03:30");
    expect(toIso(time + 120_000_000n, "UTC")).toBe("2026-12-13T14:04:05.12Z");
    expect(toLocalIso(time + 1n, "Asia/Tokyo")).toBe("2026-12-13T23:04:05");
    expect(toIso(at("1850-01-01T00:00:00Z"), "Europe/Berlin")).toBe("1850-01-01T00:53:28+00:53:28");
  });

  it("writes years outside of 0 to 9999 with a sign", () => {
    expect(toIso(at("+012026-01-01T00:00:00Z"), "UTC")).toBe("+012026-01-01T00:00:00Z");
    expect(toIso(at("-000043-03-15T00:00:00Z"), "UTC")).toBe("-000043-03-15T00:00:00Z");
    expect(toIso(at("0033-04-03T00:00:00Z"), "UTC")).toBe("0033-04-03T00:00:00Z");
  });

  it("agrees with Date", () => {
    fc.assert(
      fc.property(fc.date({ noInvalidDate: true }), (date) => {
        const iso = date.toISOString().replace(/\.?0*Z$/, "Z");
        expect(toIso(BigInt(date.getTime()) * 1_000_000n, "UTC")).toBe(
          iso.replace(/(T\d\d:\d\d:\d\d).*Z/, (all, main: string) =>
            date.getUTCMilliseconds() === 0 ? `${main}Z` : all,
          ),
        );
      }),
    );
  });

  it("writes RFC 2822 with the weekday of the time zone", () => {
    expect(toRfc2822(time, "UTC")).toBe("Sun, 13 Dec 2026 14:04:05 +0000");
    expect(toRfc2822(at("2026-12-13T23:30:00Z"), "Europe/Berlin")).toBe(
      "Mon, 14 Dec 2026 00:30:00 +0100",
    );
    expect(toRfc2822(at("2026-12-13T01:00:00Z"), "America/New_York")).toBe(
      "Sat, 12 Dec 2026 20:00:00 -0500",
    );
  });
});
