import {
  CRON_FIELDS,
  type CronDialect,
  type CronFieldName,
  type CronPart,
  FIELD_SPECS,
  WEEKDAY_CODES,
} from "./fields";
import { checkCronFields } from "./parse";

/** Every minute. Edits of an empty expression start with it. */
const EVERY_MINUTE: Readonly<Record<CronDialect, string>> = {
  unix: "* * * * *",
  quartz: "0 * * * * ?",
};

/** What a field that may be left out means without it. */
const LEFT_OUT: Readonly<Partial<Record<CronFieldName, string>>> = { second: "0", year: "*" };

const OTHER_DAY = { dayOfMonth: "dayOfWeek", dayOfWeek: "dayOfMonth" } as const;

/** Weekdays get names in Quartz, because its numbers differ from those of cron. */
function writeValue(value: number, name: CronFieldName, dialect: CronDialect): string {
  return name === "dayOfWeek" && dialect === "quartz"
    ? (WEEKDAY_CODES[value] ?? "")
    : String(value);
}

function writePart(part: CronPart, name: CronFieldName, dialect: CronDialect): string {
  const write = (value: number) => writeValue(value, name, dialect);
  const step = "step" in part && part.step > 1 ? `/${part.step}` : "";
  switch (part.kind) {
    case "all":
      return `*${step}`;
    case "value":
      return write(part.value);
    case "range": {
      // Cron needs 7 for a Sunday at the end of a range.
      const sunday = name === "dayOfWeek" && dialect === "unix" && part.to === 0 && part.from > 0;
      return `${write(part.from)}-${sunday ? "7" : write(part.to)}${step}`;
    }
    case "unspecified":
      return "?";
    case "last":
      return part.offset === 0 ? "L" : `L-${part.offset}`;
    case "nearestWeekday":
      return `${part.day}W`;
    case "lastNearestWeekday":
      return part.offset === 0 ? "LW" : `L-${part.offset}W`;
    case "lastWeekday":
      return `${write(part.weekday)}L`;
    case "nthWeekday":
      return `${write(part.weekday)}#${part.nth}`;
  }
}

/** The text of a field, the reverse of reading it. */
export function writeCronField(
  parts: readonly CronPart[],
  name: CronFieldName,
  dialect: CronDialect,
): string {
  return parts.map((part) => writePart(part, name, dialect)).join(",");
}

/**
 * Replaces one field and keeps the others, also those with errors. Null when the text can't be
 * split into fields. An empty text counts as every minute.
 *
 * Seconds and years are added when they are needed and left out when they say nothing. In Quartz,
 * the other field for days changes too, because exactly one of the two has to be `?`.
 */
export function setCronField(
  text: string,
  name: CronFieldName,
  value: string,
  dialect: CronDialect,
): string | null {
  const checks = checkCronFields(text.trim() === "" ? EVERY_MINUTE[dialect] : text, dialect);
  if (!checks.ok) return null;

  const fields = new Map(checks.value.map((check) => [check.name, check.text]));
  fields.set(name, value);
  const optional = name === "year" || (name === "second" && dialect === "unix");
  if (optional && value === LEFT_OUT[name]) fields.delete(name);

  if (dialect === "quartz" && (name === "dayOfMonth" || name === "dayOfWeek")) {
    const other = OTHER_DAY[name];
    if (value !== "?") fields.set(other, "?");
    else if (fields.get(other) === "?") fields.set(other, "*");
  }
  return CRON_FIELDS.flatMap((field) => fields.get(field) ?? []).join(" ");
}

/** The numbers that a field can have, as they are in a `CronPart`. */
export function cronFieldLimits(name: CronFieldName): { min: number; max: number } {
  const { min, max } = FIELD_SPECS[name];
  return { min, max };
}
