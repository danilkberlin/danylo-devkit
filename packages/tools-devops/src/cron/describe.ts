import {
  type CronExpression,
  type CronField,
  type CronFieldName,
  type CronPart,
  FIELD_SPECS,
  matchesEitherDay,
} from "./fields";

const MONTHS = [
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
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const NTH = ["", "first", "second", "third", "fourth", "fifth"];

/** Up to so many times of day are listed one by one. */
const MAX_TIMES = 4;
/** Steps with more values than this are described as steps, others as a list. */
const MAX_STEP_VALUES = 5;

const pad = (value: number) => String(value).padStart(2, "0");

function join(items: readonly string[], word = "and"): string {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`;
}

function ordinal(value: number): string {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return `${value}th`;
  return `${value}${["th", "st", "nd", "rd"][value % 10] ?? "th"}`;
}

/** Sorted values as text, with three or more in a row as a range. */
function spans(values: readonly number[], name: (value: number) => string = String): string[] {
  const result: string[] = [];
  for (let start = 0; start < values.length;) {
    let end = start;
    while (values[end + 1] === (values[end] ?? 0) + 1) end++;
    if (end - start < 2) end = start;
    const [from = 0, to = 0] = [values[start], values[end]];
    result.push(start === end ? name(from) : `${name(from)} to ${name(to)}`);
    start = end + 1;
  }
  return result;
}

const isFull = ({ values }: CronField, name: CronFieldName) =>
  values.length === FIELD_SPECS[name].max - FIELD_SPECS[name].min + 1;

/** The only part of a field, if it is a range without a step. */
function onlyRange({ parts }: CronField) {
  const [part] = parts;
  return parts.length === 1 && part?.kind === "range" && part.step === 1 ? part : null;
}

/** The only part of a field, if it is a step with too many values for a list. */
function onlyStep({ parts, values }: CronField, name: CronFieldName, limit: number) {
  const [part] = parts;
  if (parts.length !== 1 || values.length <= limit) return null;
  if ((part?.kind !== "all" && part?.kind !== "range") || part.step === 1) return null;
  const { min, max } = FIELD_SPECS[name];
  const [from, to] = part.kind === "all" ? [min, max] : [part.from, part.to];
  return { step: part.step, from, to, whole: from === min && to === max, toEnd: to === max };
}

interface Phrase {
  text: string;
  /** It repeats all the time, so it makes sense without the next larger unit. */
  steady: boolean;
}

/** Seconds or minutes. */
function describeUnit(field: CronField, unit: "second" | "minute"): Phrase {
  if (isFull(field, unit)) return { text: `every ${unit}`, steady: true };

  const step = onlyStep(field, unit, 2);
  if (step) {
    const text = `every ${step.step} ${unit}s`;
    if (step.whole) return { text, steady: true };
    const limits = step.toEnd
      ? `from ${unit} ${step.from}`
      : `from ${unit} ${step.from} to ${step.to}`;
    return { text: `${text} ${limits}`, steady: false };
  }
  const range = onlyRange(field);
  if (range) {
    return { text: `every ${unit} from ${unit} ${range.from} to ${range.to}`, steady: false };
  }
  const plural = field.values.length === 1 ? "" : "s";
  return { text: `at ${unit}${plural} ${join(spans(field.values))}`, steady: false };
}

/** What follows the phrase for the minutes. */
function describeHours(field: CronField, steady: boolean): string {
  if (isFull(field, "hour")) return steady ? "" : " of every hour";

  const step = onlyStep(field, "hour", 2);
  if (step) {
    const limits = step.whole
      ? ""
      : step.toEnd
        ? ` from ${pad(step.from)}:00`
        : ` from ${pad(step.from)}:00 to ${pad(step.to)}:59`;
    return `${steady ? ", in" : " of"} every ${ordinal(step.step)} hour${limits}`;
  }
  const [first = 0] = field.values;
  const range = onlyRange(field) ?? (field.values.length === 1 ? { from: first, to: first } : null);
  if (range) {
    const limits = `, between ${pad(range.from)}:00 and ${pad(range.to)}:59`;
    return steady ? limits : ` of every hour${limits}`;
  }
  return `${steady ? ", in" : " of"} the hours ${join(spans(field.values))}`;
}

function describeTime({ second, minute, hour }: CronExpression["fields"]): string {
  const noSeconds = second.values.length === 1 && second.values[0] === 0;

  if (second.values.length * minute.values.length * hour.values.length <= MAX_TIMES) {
    const times = hour.values.flatMap((h) =>
      minute.values.flatMap((m) =>
        second.values.map((s) => `${pad(h)}:${pad(m)}${noSeconds ? "" : `:${pad(s)}`}`),
      ),
    );
    return `at ${join(times)}`;
  }

  const minutes = describeUnit(minute, "minute");
  if (noSeconds) return minutes.text + describeHours(hour, minutes.steady);

  const seconds = describeUnit(second, "second");
  if (isFull(minute, "minute")) {
    const text = seconds.steady ? seconds.text : `${seconds.text} of every minute`;
    return text + describeHours(hour, true);
  }
  return `${seconds.text}, ${minutes.text}${describeHours(hour, minutes.steady)}`;
}

function describeMonthDay(part: CronPart): string | null {
  switch (part.kind) {
    case "last":
      if (part.offset === 0) return "the last day of the month";
      return `the day ${part.offset} ${part.offset === 1 ? "day" : "days"} before the last day of the month`;
    case "nearestWeekday":
      return `the weekday (Monday to Friday) nearest to day ${part.day} of the month`;
    case "lastNearestWeekday":
      return part.offset === 0
        ? "the last weekday (Monday to Friday) of the month"
        : `the weekday (Monday to Friday) nearest to ${part.offset} ${part.offset === 1 ? "day" : "days"} before the last day of the month`;
    default:
      return null;
  }
}

/** Null when every day matches. */
function describeDaysOfMonth(field: CronField): string | null {
  if (field.text === "?" || isFull(field, "dayOfMonth")) return null;

  const step = onlyStep(field, "dayOfMonth", MAX_STEP_VALUES);
  if (step) {
    const limits = step.toEnd ? `from day ${step.from}` : `from day ${step.from} to ${step.to}`;
    return `on every ${ordinal(step.step)} day of the month ${limits}`;
  }
  const range = onlyRange(field);
  const days = range ? [`${range.from} to ${range.to}`] : spans(field.values);
  const plural = field.values.length === 1 ? "" : "s";
  return `on ${join([
    ...(days.length > 0 ? [`day${plural} ${join(days)} of the month`] : []),
    ...field.parts.flatMap((part) => describeMonthDay(part) ?? []),
  ])}`;
}

/** Null when every day matches. */
function describeDaysOfWeek(field: CronField): string | null {
  if (field.text === "?" || isFull(field, "dayOfWeek")) return null;

  const name = (weekday: number) => WEEKDAYS[weekday % 7] ?? "";
  const [part] = field.parts;
  if (part?.kind === "lastWeekday") return `on the last ${name(part.weekday)} of the month`;
  if (part?.kind === "nthWeekday") {
    return `on the ${NTH[part.nth]} ${name(part.weekday)} of the month`;
  }
  const range = onlyRange(field);
  if (range && range.from !== range.to) return `${name(range.from)} to ${name(range.to)}`;
  // Lists end with the weekend.
  const days = field.values.map((value) => (value === 0 ? 7 : value)).sort((a, b) => a - b);
  return `on ${join(spans(days, name))}`;
}

function describeDays(expression: CronExpression): string | null {
  const monthDays = describeDaysOfMonth(expression.fields.dayOfMonth);
  const weekdays = describeDaysOfWeek(expression.fields.dayOfWeek);
  if (matchesEitherDay(expression)) {
    // If one of them is every day, the other doesn't matter.
    return monthDays && weekdays && `${monthDays}, or ${weekdays}`;
  }
  if (monthDays && weekdays) return `${monthDays}, but only ${weekdays}`;
  return monthDays ?? weekdays;
}

function describeMonths(field: CronField): string | null {
  if (isFull(field, "month")) return null;
  const name = (month: number) => MONTHS[month - 1] ?? "";
  const range = onlyRange(field);
  if (range && range.from !== range.to) return `from ${name(range.from)} to ${name(range.to)}`;
  return `in ${join(spans(field.values, name))}`;
}

function describeYears(field: CronField): string | null {
  if (isFull(field, "year")) return null;
  const step = onlyStep(field, "year", MAX_STEP_VALUES);
  if (step) {
    const limits = step.toEnd ? `from ${step.from}` : `from ${step.from} to ${step.to}`;
    return `in every ${ordinal(step.step)} year ${limits}`;
  }
  const range = onlyRange(field);
  if (range && range.from !== range.to) return `from ${range.from} to ${range.to}`;
  return `in ${join(spans(field.values))}`;
}

/** An expression in English, e.g. "At 09:00, Monday to Friday". */
export function describeCron(expression: CronExpression): string {
  const { fields } = expression;
  const text = [
    describeTime(fields),
    describeDays(expression),
    describeMonths(fields.month),
    describeYears(fields.year),
  ]
    .filter((phrase) => phrase !== null)
    .join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
