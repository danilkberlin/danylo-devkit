import { offsetAt, toWallTime } from "./zone";

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Nanoseconds in each unit of Unix time. */
export const UNIT_NANOSECONDS = {
  s: 1_000_000_000n,
  ms: 1_000_000n,
  us: 1000n,
  ns: 1n,
} as const;
export type TimeUnit = keyof typeof UNIT_NANOSECONDS;

const pad = (value: number, length = 2) => String(Math.abs(value)).padStart(length, "0");

/** Rounds down, also before 1970: -0.5 s belongs to the second -1. */
export function floorDivide(value: bigint, divisor: bigint): bigint {
  const result = value / divisor;
  return value % divisor < 0n ? result - 1n : result;
}

/** Unix time in whole units. */
export function toUnix(ns: bigint, unit: TimeUnit): string {
  return String(floorDivide(ns, UNIT_NANOSECONDS[unit]));
}

function formatYear(year: number): string {
  if (year >= 0 && year <= 9999) return pad(year, 4);
  return `${year < 0 ? "-" : "+"}${pad(year, 6)}`;
}

/** The distance from UTC, e.g. `+01:00`. Old local times can have seconds, too. */
export function formatOffset(offsetMs: number, separator = ":"): string {
  const seconds = Math.abs(offsetMs) / 1000;
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  if (seconds % 60 !== 0) parts.push(seconds % 60);
  return (offsetMs < 0 ? "-" : "+") + parts.map((part) => pad(part)).join(separator);
}

/** `2026-12-13T15:04:05`, the value of a date picker. Without fractions of a second. */
export function toLocalIso(ns: bigint, timeZone: string): string {
  const wall = toWallTime(Number(floorDivide(ns, UNIT_NANOSECONDS.ms)), timeZone);
  const date = [formatYear(wall.year), pad(wall.month), pad(wall.day)].join("-");
  return `${date}T${[wall.hour, wall.minute, wall.second].map((part) => pad(part)).join(":")}`;
}

/** ISO 8601 (and RFC 3339) with the offset of the time zone, `Z` for UTC. */
export function toIso(ns: bigint, timeZone: string): string {
  const fraction = String(ns - floorDivide(ns, UNIT_NANOSECONDS.s) * UNIT_NANOSECONDS.s)
    .padStart(9, "0")
    // eslint-disable-next-line sonarjs/super-linear-regex -- the text has nine digits
    .replace(/0+$/, "");
  const offset = offsetAt(Number(floorDivide(ns, UNIT_NANOSECONDS.ms)), timeZone);
  const zone = timeZone === "UTC" ? "Z" : formatOffset(offset);
  return `${toLocalIso(ns, timeZone)}${fraction && `.${fraction}`}${zone}`;
}

/** The format of e-mails, e.g. `Sun, 13 Dec 2026 15:04:05 +0100`. */
export function toRfc2822(ns: bigint, timeZone: string): string {
  const ms = Number(floorDivide(ns, UNIT_NANOSECONDS.ms));
  const { year, month, day, hour, minute, second } = toWallTime(ms, timeZone);
  const offset = offsetAt(ms, timeZone);
  // The weekday of the wall time, read as if it were UTC.
  const weekday = WEEKDAYS[new Date(Math.floor(ms / 1000) * 1000 + offset).getUTCDay()];
  const date = `${pad(day)} ${MONTHS[month - 1]} ${formatYear(year)}`;
  const time = [hour, minute, second].map((part) => pad(part)).join(":");
  return `${weekday}, ${date} ${time} ${formatOffset(offset, "").slice(0, 5)}`;
}
