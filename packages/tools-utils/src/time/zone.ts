/** A date and time as a clock on the wall shows it, without saying where. */
export interface WallTime {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const HOUR = 3_600_000;

/** Milliseconds since 1970, as if the wall time were in UTC. Also right for years below 100. */
export function wallToUtc({ year, month, day, hour, minute, second }: WallTime): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second);
  return date.getTime();
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      calendar: "gregory",
      numberingSystem: "latn",
      hourCycle: "h23",
      era: "short",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The wall time in a time zone. Throws on an unknown time zone. */
export function toWallTime(ms: number, timeZone: string): WallTime {
  const parts = Object.fromEntries(
    getFormatter(timeZone)
      .formatToParts(ms)
      .map(({ type, value }) => [type, value]),
  );
  const year = Number(parts.year);
  return {
    // There is no year 0 in this output: 1 BC is the year 0 of ISO 8601.
    year: parts.era?.startsWith("B") ? 1 - year : year,
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** How far a time zone is ahead of UTC at a moment, in milliseconds. */
export function offsetAt(ms: number, timeZone: string): number {
  return wallToUtc(toWallTime(ms, timeZone)) - Math.floor(ms / 1000) * 1000;
}

export interface ZonedMoment {
  /** Milliseconds since 1970. */
  ms: number;
  /**
   * `skipped`: the clocks jump over this time, so the time after the jump is used.
   * `repeated`: it happens twice, because the clocks go back. The first one is used.
   */
  kind: "normal" | "skipped" | "repeated";
}

/** The moment at which the clocks of a time zone show a time. */
export function fromWallTime(wall: WallTime, timeZone: string): ZonedMoment {
  const utc = wallToUtc(wall);
  // No zone is more than a day away from UTC, and none changes its clocks twice in two days.
  const before = offsetAt(utc - 24 * HOUR, timeZone);
  const after = offsetAt(utc + 24 * HOUR, timeZone);
  const matches = [...new Set([before, after])]
    .filter((offset) => offsetAt(utc - offset, timeZone) === offset)
    .map((offset) => utc - offset);

  const [first] = matches;
  if (first === undefined) return { ms: utc - before, kind: "skipped" };
  return { ms: Math.min(...matches), kind: matches.length > 1 ? "repeated" : "normal" };
}
