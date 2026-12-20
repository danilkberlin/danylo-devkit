import { err, ok, type Result, type ToolError } from "@devkit/core";

import { MONTHS, type TimeUnit, UNIT_NANOSECONDS, WEEKDAYS } from "./format";
import { fromWallTime, type WallTime, wallToUtc } from "./zone";

export interface ParsedTime {
  /** Nanoseconds since 1970 in UTC. */
  ns: bigint;
  /** How the text was read. */
  format: TimeUnit | "iso" | "rfc2822";
}

export interface ParseTimeOptions {
  /** For dates that don't say where they are. */
  timeZone: string;
  /** The unit of numbers; `auto` goes by their size. */
  unit?: TimeUnit | "auto";
}

/**
 * A little less than the range of `Date`, about 270,000 years before and after 1970. The rest
 * leaves room for time zones.
 */
const MAX_MILLISECONDS = 8_639_000_000_000_000;

const NUMBER = /^([+-]?)(\d+)(?:\.(\d+))?$/;
const ISO =
  /^([+-]\d{6}|\d{4})-?(\d{2})-?(\d{2})(?:[Tt ](\d{2}):?(\d{2})(?::?(\d{2})(?:[.,](\d{1,9})\d*)?)?\s*([Zz]|[+-]\d{2}(?::?\d{2})?)?)?$/;
const RFC2822 =
  /^(?:([a-z]{3}),?\s+)?(\d{1,2})\s+([a-z]{3})\s+(\d{4}|\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?(?:\s*([+-]\d{4}|[a-z]{1,3}))?(?:\s*\([^)]*\))?$/i;

/** The zone names that RFC 2822 knows, in hours from UTC. */
const ZONE_NAMES: Readonly<Record<string, number>> = {
  Z: 0,
  UT: 0,
  UTC: 0,
  GMT: 0,
  EST: -5,
  EDT: -4,
  CST: -6,
  CDT: -5,
  MST: -7,
  MDT: -6,
  PST: -8,
  PDT: -7,
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * The unit of a Unix time by its number of digits: up to 11 are seconds, up to 14
 * milliseconds, up to 17 microseconds. That is right for seconds until the year 5138, and for
 * the other units from March 1973 on.
 */
export function detectUnit(value: bigint): TimeUnit {
  const digits = String(value < 0n ? -value : value).length;
  if (digits <= 11) return "s";
  if (digits <= 14) return "ms";
  return digits <= 17 ? "us" : "ns";
}

/** Milliseconds of an offset such as `+01:00`, `-0330` or `+01`. */
function readOffset(text: string): number {
  const digits = text.slice(1).replace(":", "").padEnd(4, "0");
  const minutes = Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2));
  return (text.startsWith("-") ? -1 : 1) * minutes * 60_000;
}

function checkWallTime({ year, month, day, hour, minute, second }: WallTime): string | null {
  const name = MONTH_NAMES[month - 1];
  if (!name) return `There is no month ${month}.`;
  const days = new Date(
    wallToUtc({ year, month: month + 1, day: 0, hour: 0, minute: 0, second: 0 }),
  ).getUTCDate();
  if (day < 1 || day > days) return `${name} ${year} has ${days} days, not ${day}.`;
  // ISO 8601 allows 24:00 for the end of a day.
  if (hour > 24 || (hour === 24 && (minute > 0 || second > 0))) return `There is no hour ${hour}.`;
  if (minute > 59) return `There is no minute ${minute}.`;
  if (second > 59) return `There is no second ${second} in Unix time.`;
  return null;
}

/** A date with its offset in milliseconds, or in the given time zone. */
function readDate(
  wall: WallTime,
  fraction: string,
  offset: number | undefined,
  format: "iso" | "rfc2822",
  timeZone: string,
  warnings: ToolError[],
): Result<ParsedTime> {
  const problem = checkWallTime(wall);
  if (problem) {
    return err({ code: "invalid-date", message: problem, hint: "Correct the date or the time." });
  }

  // eslint-disable-next-line sonarjs/no-inverted-boolean-check -- `!(x <= max)` is also true for NaN
  if (!(Math.abs(wallToUtc(wall)) <= MAX_MILLISECONDS)) return outOfRange();

  let ms: number;
  if (offset === undefined) {
    const moment = fromWallTime(wall, timeZone);
    ms = moment.ms;
    const notes = {
      normal: {
        code: "no-time-zone",
        message: `The time has no time zone. It is read as ${timeZone}.`,
        hint: "Add Z for UTC or an offset such as +01:00 to be exact.",
        severity: "info",
      },
      skipped: {
        code: "skipped-time",
        message: `This time doesn't exist in ${timeZone}: the clocks go forward and skip it.`,
        hint: "The time after the change is used.",
        severity: "warning",
      },
      repeated: {
        code: "repeated-time",
        message: `This time happens twice in ${timeZone}, because the clocks go back.`,
        hint: "The first one is used. Add an offset such as +01:00 to choose the second.",
        severity: "warning",
      },
    } as const satisfies Record<string, ToolError>;
    warnings.push(notes[moment.kind]);
  } else {
    ms = wallToUtc(wall) - offset;
  }
  const ns = BigInt(ms) * UNIT_NANOSECONDS.ms + BigInt(fraction.padEnd(9, "0"));
  return ok({ ns, format }, warnings);
}

function outOfRange() {
  return err({
    code: "out-of-range",
    message: "This time is too far away.",
    hint: "Dates work for about 270,000 years before and after 1970. Check the unit of the number.",
  });
}

/**
 * Reads a Unix time in seconds, milliseconds, microseconds or nanoseconds, a date in ISO 8601
 * or one in RFC 2822.
 */
export function parseTime(
  text: string,
  { timeZone, unit = "auto" }: ParseTimeOptions,
): Result<ParsedTime> {
  const trimmed = text.trim();

  const number = NUMBER.exec(trimmed);
  if (number) {
    const [, sign, digits = "", decimals = ""] = number;
    const found = unit === "auto" ? detectUnit(BigInt(digits)) : unit;
    const factor = UNIT_NANOSECONDS[found];
    // Digits behind the point that are smaller than a nanosecond are cut off.
    const places = String(factor).length - 1;
    const size =
      BigInt(digits) * factor + BigInt(decimals.slice(0, places).padEnd(places, "0") || "0");
    if (size > BigInt(MAX_MILLISECONDS) * UNIT_NANOSECONDS.ms) return outOfRange();
    return ok({ ns: sign === "-" ? -size : size, format: found });
  }

  const iso = ISO.exec(trimmed);
  if (iso) {
    const [, year, month, day, hour = "0", minute = "0", second = "0", fraction = "", zone] = iso;
    const wall = {
      year: Number(year),
      month: Number(month),
      day: Number(day),
      hour: Number(hour),
      minute: Number(minute),
      second: Number(second),
    };
    const offset = zone === undefined ? undefined : /z/i.test(zone) ? 0 : readOffset(zone);
    return readDate(wall, fraction, offset, "iso", timeZone, []);
  }

  const mail = RFC2822.exec(trimmed);
  const monthIndex = MONTHS.findIndex((name) => name.toLowerCase() === mail?.[3]?.toLowerCase());
  if (mail && monthIndex !== -1) {
    const [, weekday, day, , shortYear = "", hour, minute, second = "0", zone] = mail;
    const year = Number(shortYear);
    const wall = {
      // Two digits are from before 2000, see section 4.3 of the RFC.
      year: shortYear.length > 2 ? year : year < 50 ? 2000 + year : 1900 + year,
      month: monthIndex + 1,
      day: Number(day),
      hour: Number(hour),
      minute: Number(minute),
      second: Number(second),
    };
    const hours = ZONE_NAMES[zone?.toUpperCase() ?? ""];
    let offset: number | undefined;
    if (zone !== undefined && /^[+-]/.test(zone)) offset = readOffset(zone);
    else if (hours !== undefined) offset = hours * 3_600_000;
    else if (zone !== undefined) {
      return err({
        code: "unknown-zone",
        message: `“${zone}” is not a time zone of RFC 2822.`,
        hint: "Such names are ambiguous. Use an offset such as +0100 instead.",
      });
    }

    const warnings: ToolError[] = [];
    const real = WEEKDAYS[new Date(wallToUtc(wall)).getUTCDay()];
    if (weekday && checkWallTime(wall) === null && weekday.toLowerCase() !== real?.toLowerCase()) {
      warnings.push({
        code: "wrong-weekday",
        message: `The weekday is wrong: this day is a ${real}.`,
        hint: "The weekday is ignored. Check the date.",
        severity: "warning",
      });
    }
    return readDate(wall, "", offset, "rfc2822", timeZone, warnings);
  }

  return err({
    code: "unknown-format",
    message: "This is not a time in a known format.",
    hint: "Use a Unix time such as 1700000000, or a date such as 2026-12-13T15:04:05Z or 13 Dec 2026 15:04:05 +0100.",
  });
}
