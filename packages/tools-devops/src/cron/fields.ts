/** `unix` is crontab with optional seconds, `quartz` the scheduler for Java. */
export const CRON_DIALECTS = ["unix", "quartz"] as const;
export type CronDialect = (typeof CRON_DIALECTS)[number];

/** In the order in which an expression has them. */
export const CRON_FIELDS = [
  "second",
  "minute",
  "hour",
  "dayOfMonth",
  "month",
  "dayOfWeek",
  "year",
] as const;
export type CronFieldName = (typeof CRON_FIELDS)[number];

/**
 * One item of a field. Days of the week are 0 (Sunday) to 6 in both dialects, whatever the
 * expression calls them. Ranges may wrap around: 22 to 2, or Friday (5) to Monday (1).
 */
export type CronPart =
  /** `*` or, with a step, `*\/5`. */
  | { kind: "all"; step: number }
  | { kind: "value"; value: number }
  | { kind: "range"; from: number; to: number; step: number }
  /** `?`: the other day field decides. */
  | { kind: "unspecified" }
  /** `L` or `L-3`: so many days before the last day of the month. */
  | { kind: "last"; offset: number }
  /** `15W`: the day from Monday to Friday that is nearest, in the same month. */
  | { kind: "nearestWeekday"; day: number }
  /** `LW` or `L-3W`. */
  | { kind: "lastNearestWeekday"; offset: number }
  /** `6L`: the last such day of the month. */
  | { kind: "lastWeekday"; weekday: number }
  /** `6#3`: the third such day of the month. */
  | { kind: "nthWeekday"; weekday: number; nth: number };

export interface CronField {
  /** As written. Empty when the field was left out. */
  text: string;
  parts: CronPart[];
  /** The numbers that match, sorted. Without days that depend on the month, such as `L`. */
  values: number[];
}

export interface CronExpression {
  dialect: CronDialect;
  /** Seconds that were left out are 0, and years that were left out are all years. */
  fields: Record<CronFieldName, CronField>;
}

export interface FieldSpec {
  label: string;
  min: number;
  max: number;
  names?: readonly string[];
}

export const MONTH_CODES = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
] as const;

export const WEEKDAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"] as const;

/** Limits of the values in a `CronPart`. */
export const FIELD_SPECS: Readonly<Record<CronFieldName, FieldSpec>> = {
  second: { label: "second", min: 0, max: 59 },
  minute: { label: "minute", min: 0, max: 59 },
  hour: { label: "hour", min: 0, max: 23 },
  dayOfMonth: { label: "day of the month", min: 1, max: 31 },
  month: { label: "month", min: 1, max: 12, names: MONTH_CODES },
  dayOfWeek: { label: "day of the week", min: 0, max: 6, names: WEEKDAY_CODES },
  year: { label: "year", min: 1970, max: 2099 },
};

/** The sorted numbers that the parts of a field match. */
export function valuesOf(parts: readonly CronPart[], { min, max }: FieldSpec): number[] {
  const size = max - min + 1;
  const values = new Set<number>();
  for (const part of parts) {
    if (part.kind === "value") values.add(part.value);
    else if (part.kind === "all") {
      for (let value = min; value <= max; value += part.step) values.add(value);
    } else if (part.kind === "range") {
      const to = part.to < part.from ? part.to + size : part.to;
      for (let value = part.from; value <= to; value += part.step) {
        values.add(value > max ? value - size : value);
      }
    }
  }
  return [...values].sort((a, b) => a - b);
}

/**
 * Whether a day has to match only one of the two day fields. Cron does that when neither of
 * them starts with `*`.
 */
export function matchesEitherDay({ dialect, fields }: CronExpression): boolean {
  return (
    dialect === "unix" &&
    !fields.dayOfMonth.text.startsWith("*") &&
    !fields.dayOfWeek.text.startsWith("*")
  );
}
