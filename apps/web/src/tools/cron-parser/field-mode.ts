import {
  type CronDialect,
  type CronField,
  cronFieldLimits,
  type CronFieldName,
  type CronPart,
} from "@devkit/tools-devops";

/** The ways to fill in a field with the builder. `custom` is everything else. */
export type FieldMode =
  | "every"
  | "step"
  | "values"
  | "range"
  | "unspecified"
  | "last"
  | "nearestWeekday"
  | "lastNearestWeekday"
  | "lastWeekday"
  | "nthWeekday"
  | "custom";

const COMMON: readonly FieldMode[] = ["every", "step", "values", "range"];

/** The modes that a user can choose for a field. */
export function modesOf(name: CronFieldName, dialect: CronDialect): readonly FieldMode[] {
  if (dialect === "quartz" && name === "dayOfMonth") {
    return [...COMMON, "unspecified", "last", "nearestWeekday", "lastNearestWeekday"];
  }
  if (dialect === "quartz" && name === "dayOfWeek") {
    return [...COMMON, "unspecified", "lastWeekday", "nthWeekday"];
  }
  return COMMON;
}

/** The mode that shows a field completely. */
export function modeOf({ parts }: Pick<CronField, "parts">): FieldMode {
  const [part] = parts;
  if (!part) return "custom";
  if (parts.length > 1) {
    const numbers = parts.every(({ kind }) => kind === "value" || kind === "range");
    return numbers ? "values" : "custom";
  }
  if (part.kind === "all") return part.step === 1 ? "every" : "step";
  return part.kind === "value" ? "values" : part.kind;
}

const DEFAULT_RANGES: Readonly<Record<Exclude<CronFieldName, "year">, [number, number]>> = {
  second: [0, 30],
  minute: [0, 30],
  hour: [9, 17],
  dayOfMonth: [1, 15],
  month: [1, 6],
  dayOfWeek: [1, 5],
};

/**
 * What a field contains right after its mode was chosen. A list starts with the values that the
 * field had before, unless these were all of them.
 */
export function startMode(
  mode: Exclude<FieldMode, "custom">,
  name: CronFieldName,
  values: readonly number[],
  currentYear: number,
): CronPart[] {
  const [from, to] = name === "year" ? [currentYear, currentYear + 1] : DEFAULT_RANGES[name];
  const { min, max } = cronFieldLimits(name);
  switch (mode) {
    case "every":
      return [{ kind: "all", step: 1 }];
    case "step":
      return [{ kind: "all", step: name === "second" || name === "minute" ? 5 : 2 }];
    case "values": {
      const kept = values.length > 0 && values.length < max - min + 1 ? values : [from];
      return kept.map((value) => ({ kind: "value", value }));
    }
    case "range":
      return [{ kind: "range", from, to, step: 1 }];
    case "unspecified":
      return [{ kind: "unspecified" }];
    case "last":
    case "lastNearestWeekday":
      return [{ kind: mode, offset: 0 }];
    case "nearestWeekday":
      return [{ kind: "nearestWeekday", day: 15 }];
    case "lastWeekday":
      return [{ kind: "lastWeekday", weekday: 5 }];
    case "nthWeekday":
      return [{ kind: "nthWeekday", weekday: 1, nth: 1 }];
  }
}

/**
 * Moves one end of a range. The other end follows when the range would end before it starts,
 * except in Quartz, where hours such as 22 to 2 go past midnight.
 */
export function moveRange(
  range: Extract<CronPart, { kind: "range" }>,
  change: { from: number } | { to: number },
  name: CronFieldName,
  dialect: CronDialect,
): CronPart {
  const next = { ...range, ...change };
  const endsOnSunday = name === "dayOfWeek" && next.to === 0;
  if (next.from <= next.to || endsOnSunday || (dialect === "quartz" && name !== "year")) {
    return next;
  }
  return "from" in change ? { ...next, to: next.from } : { ...next, from: next.to };
}

/** Adds a value to a list or removes it. The last one stays, because a field can't be empty. */
export function toggleValue(values: readonly number[], value: number): CronPart[] {
  const rest = values.filter((other) => other !== value);
  const next = rest.length < values.length ? rest : [...values, value].sort((a, b) => a - b);
  return (next.length > 0 ? next : values).map((item) => ({ kind: "value", value: item }));
}
