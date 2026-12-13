import { describe, expect, it } from "vitest";

import { checkValidity, formatTime } from "../index";

const NOW = 1_800_000_000;
const check = (payload: Record<string, unknown>, clockSkew?: number) =>
  checkValidity(payload, { now: NOW * 1000, clockSkew });

describe("checkValidity", () => {
  it.each([
    [{ exp: NOW + 1 }, "valid"],
    [{ exp: NOW }, "expired"],
    [{ exp: NOW - 1 }, "expired"],
    [{ nbf: NOW, exp: NOW + 1 }, "valid"],
    [{ nbf: NOW + 1, exp: NOW + 2 }, "not-yet-valid"],
    [{ nbf: NOW + 1 }, "not-yet-valid"],
    [{ nbf: NOW }, "no-expiry"],
    [{}, "no-expiry"],
    [{ exp: String(NOW + 1) }, "unknown"],
    [{ exp: NOW + 1, nbf: null }, "unknown"],
    [{ exp: NOW - 1, nbf: "x" }, "expired"],
  ])("finds that %j is %s", (payload, state) => {
    expect(check(payload)).toBe(state);
  });

  it("allows for clock skew at both ends", () => {
    expect(check({ exp: NOW - 59 }, 60)).toBe("valid");
    expect(check({ exp: NOW - 60 }, 60)).toBe("expired");
    expect(check({ nbf: NOW + 60 }, 60)).toBe("no-expiry");
    expect(check({ nbf: NOW + 61 }, 60)).toBe("not-yet-valid");
  });
});

describe("formatTime", () => {
  it("uses the time zone, with daylight saving time", () => {
    expect(formatTime(1_300_819_380, "UTC")).toBe("22 Mar 2011, 18:43:00 UTC");
    expect(formatTime(1_300_819_380, "Asia/Tokyo")).toContain("23 Mar 2011, 03:43:00");
    expect(formatTime(1_784_000_000, "Europe/Berlin")).toContain("14 Jul 2026, 05:33:20");
    expect(formatTime(1_800_000_000, "Europe/Berlin")).toContain("15 Jan 2027, 09:00:00");
  });

  it("returns null when there is no such date", () => {
    expect(formatTime(1e15, "UTC")).toBeNull();
    expect(formatTime(NaN, "UTC")).toBeNull();
  });
});
