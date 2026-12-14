import { type ToolError } from "@devkit/core";

import {
  type CronDialect,
  type CronFieldName,
  type CronPart,
  FIELD_SPECS,
  type FieldSpec,
} from "./fields";

/** A problem at an offset of a field. */
export class CronError extends Error {
  constructor(
    readonly code: string,
    readonly offset: number,
    message: string,
    readonly hint: string,
  ) {
    super(message);
  }
}

export type FieldWarning = Omit<ToolError, "line" | "column"> & { offset: number };

export interface ParsedField {
  parts: CronPart[];
  warnings: FieldWarning[];
}

interface Context {
  name: CronFieldName;
  spec: FieldSpec;
  dialect: CronDialect;
  warnings: FieldWarning[];
}

const QUARTZ_ONLY = /^(?:\?|L(?:-\d+)?W?|\d+W|(?:\d+|[A-Z]{3})L|[^#]*#.*)$/;

/** The numbers a field accepts in an expression, which for weekdays differ from the model. */
function limitsOf({ name, spec, dialect }: Context): { min: number; max: number } {
  if (name !== "dayOfWeek") return spec;
  return dialect === "quartz" ? { min: 1, max: 7 } : { min: 0, max: 7 };
}

function describeLimits(context: Context): string {
  const { min, max } = limitsOf(context);
  if (context.name === "dayOfWeek") {
    return context.dialect === "quartz"
      ? "Use 1 (Sunday) to 7 (Saturday), or SUN to SAT."
      : "Use 0 (Sunday) to 6 (Saturday), 7 for Sunday, or SUN to SAT.";
  }
  const names = context.name === "month" ? ", or JAN to DEC" : "";
  return `Use ${min} to ${max}${names}.`;
}

const withArticle = ({ label }: FieldSpec) => `${label === "hour" ? "an" : "a"} ${label}`;

/** Reads a number or a name as it is written: weekdays aren't converted yet. */
function readValue(text: string, offset: number, context: Context): number {
  const { spec, name, dialect } = context;
  const { min, max } = limitsOf(context);
  if (/^\d+$/.test(text)) {
    const value = Number(text);
    if (value >= min && value <= max) return value;
    throw new CronError(
      "out-of-range",
      offset,
      `${text} is not ${withArticle(spec)}.`,
      describeLimits(context),
    );
  }
  const index = spec.names?.indexOf(text) ?? -1;
  if (index !== -1) return name === "dayOfWeek" && dialect === "unix" ? index : index + 1;
  throw new CronError(
    "invalid-value",
    offset,
    text === ""
      ? `A value is missing in the field for the ${spec.label}.`
      : `“${text}” is not ${withArticle(spec)}.`,
    describeLimits(context),
  );
}

/** Weekdays as in the model, other values unchanged. */
function toModel(value: number, { name, dialect }: Context): number {
  if (name !== "dayOfWeek") return value;
  return dialect === "quartz" ? value - 1 : value % 7;
}

function readStep(text: string, offset: number, context: Context): number {
  const { spec, name, dialect, warnings } = context;
  if (!/^\d+$/.test(text) || Number(text) === 0) {
    throw new CronError(
      "invalid-step",
      offset,
      text === ""
        ? "The number after “/” is missing."
        : `“${text}” is not a step for the ${spec.label}.`,
      "Use a whole number from 1 on, as in */5.",
    );
  }
  const step = Number(text);
  const size = spec.max - spec.min + 1;
  // Quartz allows a step of 31 days, 12 months and 7 weekdays, but not of 60 minutes.
  if (step > (spec.min === 0 && name !== "dayOfWeek" ? spec.max : size)) {
    const message = `A step of ${text} is larger than the field for the ${spec.label}.`;
    if (dialect === "quartz") {
      throw new CronError("step-too-large", offset, message, "Use a smaller step.");
    }
    warnings.push({
      code: "step-too-large",
      message,
      hint: "Only the first value matches.",
      severity: "warning",
      offset,
    });
  } else if (spec.min === 0 && name !== "dayOfWeek" && size % step !== 0) {
    warnings.push({
      code: "uneven-step",
      message: `A step of ${step} doesn't fit evenly into ${size} ${name}s.`,
      hint: "It starts again each time the field does, so the last interval is shorter.",
      severity: "info",
      offset,
    });
  }
  return step;
}

/** `L`, `W`, `#` and `?`. Null when the text has none of them. */
function readSpecial(text: string, offset: number, context: Context): CronPart | null {
  const { name, spec, dialect } = context;
  if (!QUARTZ_ONLY.test(text)) return null;

  if (dialect === "unix") {
    throw new CronError(
      "quartz-only",
      offset,
      `“${text}” only works in Quartz.`,
      text === "?" ? "Use * instead." : "Switch to Quartz, or write the values as numbers.",
    );
  }

  const invalid = (hint: string) =>
    new CronError(
      "misplaced-character",
      offset,
      `“${text}” doesn't work for the ${spec.label}.`,
      hint,
    );

  if (text === "?") {
    if (name === "dayOfMonth" || name === "dayOfWeek") return { kind: "unspecified" };
    throw invalid("? is only for the two fields for days. Use * instead.");
  }

  if (name === "dayOfMonth") {
    const last = /^L(?:-(\d+))?(W?)$/.exec(text);
    if (last) {
      const before = Number(last[1] ?? 0);
      if (before > 30) {
        throw new CronError(
          "out-of-range",
          offset,
          `No month has a day ${before} days before its last one.`,
          "Use L-1 to L-30.",
        );
      }
      return { kind: last[2] ? "lastNearestWeekday" : "last", offset: before };
    }
    const nearest = /^(\d+)W$/.exec(text);
    if (nearest) {
      return { kind: "nearestWeekday", day: readValue(nearest[1] ?? "", offset, context) };
    }
    throw invalid(
      "Use L, L-3, LW or 15W here. Weekdays go into the field for the day of the week.",
    );
  }

  if (name === "dayOfWeek") {
    // Alone, it is the last day of the week.
    if (text === "L") return { kind: "value", value: 6 };
    const last = /^(\d+|[A-Z]{3})L$/.exec(text);
    if (last) {
      const weekday = toModel(readValue(last[1] ?? "", offset, context), context);
      return { kind: "lastWeekday", weekday };
    }
    const hash = text.indexOf("#");
    if (hash !== -1) {
      const weekday = toModel(readValue(text.slice(0, hash), offset, context), context);
      const nth = text.slice(hash + 1);
      if (!/^[1-5]$/.test(nth)) {
        throw new CronError(
          "invalid-nth",
          offset + hash + 1,
          nth === ""
            ? "The number after “#” is missing."
            : `A month can't have a weekday number “${nth}”.`,
          "Use 1 to 5 after #, e.g. FRI#3 for the third Friday.",
        );
      }
      return { kind: "nthWeekday", weekday, nth: Number(nth) };
    }
    throw invalid("Use FRIL for the last Friday or FRI#3 for the third one.");
  }

  throw invalid("L, W and # are only for the two fields for days.");
}

function readPart(text: string, offset: number, context: Context): CronPart {
  const { name, spec, dialect, warnings } = context;
  const special = readSpecial(text, offset, context);
  if (special) return special;

  const slash = text.indexOf("/");
  const base = slash === -1 ? text : text.slice(0, slash);
  const step = slash === -1 ? 1 : readStep(text.slice(slash + 1), offset + slash + 1, context);

  // Quartz reads "/5" like "*/5".
  if (base === "*" || (base === "" && slash !== -1 && dialect === "quartz")) {
    return { kind: "all", step };
  }

  const dash = base.indexOf("-");
  if (dash === -1) {
    const value = readValue(base, offset, context);
    if (slash === -1) return { kind: "value", value: toModel(value, context) };
    if (dialect === "unix") {
      const { max } = spec;
      warnings.push({
        code: "start-with-step",
        message: `Many versions of cron don't accept “${text}”.`,
        hint: `Use ${base}-${max}/${step} instead, which means the same.`,
        severity: "warning",
        offset,
      });
    }
    return { kind: "range", from: toModel(value, context), to: spec.max, step };
  }

  const from = readValue(base.slice(0, dash), offset, context);
  const to = readValue(base.slice(dash + 1), offset + dash + 1, context);
  const isWeekday = name === "dayOfWeek";
  // Cron reads a Sunday at the end of a range as 7.
  const wraps = to < from && !(isWeekday && to === 0);
  if (wraps && (dialect === "unix" || name === "year")) {
    const first = from === spec.max ? `${from}` : `${from}-${spec.max}`;
    const second = to === spec.min ? `${to}` : `${spec.min}-${to}`;
    throw new CronError(
      "reversed-range",
      offset,
      `The range “${base}” ends before it starts.`,
      name === "year" ? "Put the earlier year first." : `Use two ranges: ${first},${second}.`,
    );
  }
  // 0 and 7 are both Sunday, so this is the whole week and not only that day.
  if (isWeekday && dialect === "unix" && from === 0 && to === 7) {
    return { kind: "range", from: 0, to: 6, step };
  }
  return { kind: "range", from: toModel(from, context), to: toModel(to, context), step };
}

const DEPENDS_ON_MONTH: ReadonlySet<CronPart["kind"]> = new Set([
  "last",
  "nearestWeekday",
  "lastNearestWeekday",
  "lastWeekday",
  "nthWeekday",
]);

/** Reads one field. Throws a `CronError`. */
export function parseField(text: string, name: CronFieldName, dialect: CronDialect): ParsedField {
  const context: Context = { name, spec: FIELD_SPECS[name], dialect, warnings: [] };
  const items = text.toUpperCase().split(",");
  const parts: CronPart[] = [];
  let offset = 0;
  for (const item of items) {
    const part = readPart(item, offset, context);
    if (items.length > 1) {
      if (
        part.kind === "unspecified" ||
        (name === "dayOfWeek" && DEPENDS_ON_MONTH.has(part.kind))
      ) {
        throw new CronError(
          "not-in-list",
          offset,
          `“${item}” can't be part of a list.`,
          "Use it alone, and a second expression for the other values.",
        );
      }
      if (DEPENDS_ON_MONTH.has(part.kind)) {
        context.warnings.push({
          code: "new-in-quartz",
          message: `Older versions of Quartz don't accept “${item}” in a list.`,
          hint: "Use one expression for each day to be safe.",
          severity: "warning",
          offset,
        });
      }
    }
    parts.push(part);
    offset += item.length + 1;
  }
  return { parts, warnings: context.warnings };
}
