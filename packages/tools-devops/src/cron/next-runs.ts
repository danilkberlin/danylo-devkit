import { offsetAt } from "@devkit/tools-utils";

import { type CronExpression, type CronPart, FIELD_SPECS, matchesEitherDay } from "./fields";

export interface NextRunsOptions {
  /** IANA name such as `Europe/Berlin`. */
  timeZone: string;
  /** Milliseconds since 1970. Runs at this very moment don't count. */
  from: number;
  count: number;
}

export interface CronRun {
  /** Milliseconds since 1970. */
  ms: number;
  /**
   * `moved`: the clocks skip the time in the expression, so it runs right after the change.
   * `repeated`: the clocks show this time twice on that day.
   */
  kind: "normal" | "moved" | "repeated";
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Cron treats larger changes as a correction of the clock and catches up with nothing. */
const MAX_CLOCK_CHANGE = 3 * HOUR;

/** February 29 on one given weekday can be 40 years away, when a year such as 2100 is between. */
const MAX_YEARS_WITHOUT_RUN = 41;

/** A little less than the range of `Date`, to leave room for time zones. */
const MAX_TIME = 8_639_000_000_000_000;

interface Day {
  /** Midnight, as if the date were in UTC. */
  utc: number;
  year: number;
  month: number;
  day: number;
  weekday: number;
  daysInMonth: number;
}

function toDay(utc: number): Day {
  const date = new Date(utc);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  return {
    utc,
    year,
    month: month + 1,
    day: date.getUTCDate(),
    weekday: date.getUTCDay(),
    daysInMonth: new Date(Date.UTC(year, month + 1, 0)).getUTCDate(),
  };
}

/** The day from Monday to Friday that is nearest to a day without leaving its month. */
function nearestWeekday(target: number, { day, weekday, daysInMonth }: Day): number {
  const targetWeekday = (((weekday + target - day) % 7) + 7) % 7;
  if (targetWeekday === 6) return target === 1 ? 3 : target - 1;
  if (targetWeekday === 0) return target === daysInMonth ? target - 2 : target + 1;
  return target;
}

function matchesPart(part: CronPart, day: Day): boolean {
  switch (part.kind) {
    case "last":
      return day.day === day.daysInMonth - part.offset;
    case "nearestWeekday":
      return part.day <= day.daysInMonth && day.day === nearestWeekday(part.day, day);
    case "lastNearestWeekday": {
      const target = day.daysInMonth - part.offset;
      return target >= 1 && day.day === nearestWeekday(target, day);
    }
    case "lastWeekday":
      return day.weekday === part.weekday && day.day > day.daysInMonth - 7;
    case "nthWeekday":
      return day.weekday === part.weekday && Math.ceil(day.day / 7) === part.nth;
    case "unspecified":
      return true;
    default:
      // Numbers are in the values of the field.
      return false;
  }
}

function matchesDay(expression: CronExpression, day: Day): boolean {
  const { dayOfMonth, month, dayOfWeek, year } = expression.fields;
  if (!month.values.includes(day.month)) return false;
  // Only Quartz has years, so cron isn't limited to those that Quartz knows.
  if (year.text !== "" && year.text !== "*" && !year.values.includes(day.year)) return false;

  const inMonth =
    dayOfMonth.values.includes(day.day) || dayOfMonth.parts.some((part) => matchesPart(part, day));
  const inWeek =
    dayOfWeek.values.includes(day.weekday) ||
    dayOfWeek.parts.some((part) => matchesPart(part, day));
  return matchesEitherDay(expression) ? inMonth || inWeek : inMonth && inWeek;
}

interface ClockChange {
  /** How far the time zone is ahead of UTC, in milliseconds. */
  before: number;
  after: number;
  /** The moment of the change. Without one, all times are after it. */
  at: number;
}

/** The change of the clocks around a day. No time zone has two within three days. */
function findClockChange(utc: number, timeZone: string): ClockChange {
  let low = utc - DAY;
  let high = utc + 2 * DAY;
  const before = offsetAt(low, timeZone);
  const after = offsetAt(high, timeZone);
  if (before === after) return { before, after, at: -Infinity };
  while (high - low > SECOND) {
    const middle = low + Math.floor((high - low) / 2 / SECOND) * SECOND;
    if (offsetAt(middle, timeZone) === before) low = middle;
    else high = middle;
  }
  return { before, after, at: high };
}

/**
 * Finds the moments of a time on the clock. Both dialects follow their original when the clocks
 * change:
 *
 * - cron (cronie): a job at fixed times that would be skipped runs right after the change, and
 *   it doesn't run twice. A job with `*` in its hours or minutes follows the clock.
 * - Quartz: a skipped run is lost, and of two equal times only the second one counts.
 */
function findMoments(
  wall: number,
  { before, after, at }: ClockChange,
  dialect: CronExpression["dialect"],
  followsClock: boolean,
): CronRun[] {
  const first = wall - before;
  const second = wall - after;
  const hasFirst = first < at;
  const hasSecond = second >= at;
  const isLarge = Math.abs(after - before) > MAX_CLOCK_CHANGE;

  if (hasFirst && hasSecond) {
    if (dialect === "quartz") return [{ ms: second, kind: "repeated" }];
    const runs: CronRun[] = [{ ms: first, kind: "repeated" }];
    if (followsClock || isLarge) runs.push({ ms: second, kind: "repeated" });
    return runs;
  }
  if (hasFirst) return [{ ms: first, kind: "normal" }];
  if (hasSecond) return [{ ms: second, kind: "normal" }];
  return dialect === "quartz" || followsClock || isLarge ? [] : [{ ms: at, kind: "moved" }];
}

/**
 * The next times at which an expression matches, sorted. There are fewer than `count` when it
 * ends, or when it never matches. Throws on an unknown time zone.
 */
export function nextRuns(
  expression: CronExpression,
  { timeZone, from, count }: NextRunsOptions,
): CronRun[] {
  const { dialect, fields } = expression;
  const { second, minute, hour } = fields;
  const followsClock = [second, minute, hour].some(({ text }) => text.startsWith("*"));
  const lastYear = dialect === "quartz" ? FIELD_SPECS.year.max : Infinity;

  const runs = new Map<number, CronRun>();
  const sorted = () => [...runs.values()].sort((a, b) => a.ms - b.ms).slice(0, count);

  // The clocks can go back over midnight, so the day before may still have runs.
  let utc = Math.floor((from + offsetAt(from, timeZone)) / DAY) * DAY - DAY;
  let giveUpAt = utc + MAX_YEARS_WITHOUT_RUN * 366 * DAY;
  // For the same reason, a later time on the clock can be an earlier moment. When there are
  // enough runs, the search goes on until no moment before the last of them is possible.
  let enoughAt = Infinity;

  for (; utc <= giveUpAt && utc <= MAX_TIME && utc - DAY <= enoughAt; utc += DAY) {
    const day = toDay(utc);
    if (day.year > lastYear) break;
    if (!matchesDay(expression, day)) continue;

    const change = findClockChange(utc, timeZone);
    const smallest = Math.min(change.before, change.after);
    const largest = Math.max(change.before, change.after);
    for (const h of hour.values) {
      for (const m of minute.values) {
        for (const s of second.values) {
          const wall = utc + h * HOUR + m * MINUTE + s * SECOND;
          if (wall - smallest <= from) continue;
          if (wall - largest > enoughAt) return sorted();
          for (const run of findMoments(wall, change, dialect, followsClock)) {
            // Skipped runs all move to the same moment, which may have a run of its own.
            if (run.ms > from && (run.kind !== "moved" || !runs.has(run.ms))) {
              runs.set(run.ms, run);
            }
          }
          if (enoughAt === Infinity && runs.size >= count) enoughAt = Math.max(...runs.keys());
        }
      }
    }
    if (runs.size > 0) giveUpAt = utc + MAX_YEARS_WITHOUT_RUN * 366 * DAY;
  }
  return sorted();
}
