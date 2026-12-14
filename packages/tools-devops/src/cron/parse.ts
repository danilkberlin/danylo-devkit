import { err, ok, positionAt, type Result, type ToolError } from "@devkit/core";

import {
  CRON_FIELDS,
  type CronDialect,
  type CronExpression,
  type CronField,
  type CronFieldName,
  type CronPart,
  FIELD_SPECS,
  matchesEitherDay,
  valuesOf,
} from "./fields";
import { CronError, parseField } from "./parse-field";

/** Longest expression, in characters. */
export const MAX_CRON_LENGTH = 1000;

/** A field of the input with its own result, so that every field can show its problems. */
export interface CronFieldCheck {
  name: CronFieldName;
  text: string;
  /** Where the field is in the input, as string indexes. */
  start: number;
  end: number;
  result: Result<CronField>;
}

const MACROS: Readonly<Record<string, string>> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

/** Days of the longest month of each number: February in a leap year. */
const MONTH_LENGTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

interface Word {
  text: string;
  start: number;
  end: number;
}

function splitWords(text: string): Word[] {
  return [...text.matchAll(/\S+/g)].map((match) => ({
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
  }));
}

/** The words of an expression, with macros such as `@daily` written out. */
function readWords(text: string, dialect: CronDialect): Result<Word[]> {
  const words = splitWords(text);
  const [first] = words;
  if (!first) {
    return err({
      code: "empty-input",
      message: "There is no expression to read.",
      hint: `Type one first, e.g. ${dialect === "unix" ? "0 9 * * 1-5" : "0 0 9 ? * MON-FRI"}.`,
      line: 1,
      column: 1,
    });
  }
  if (text.length > MAX_CRON_LENGTH) {
    return err({
      code: "too-large",
      message: `The expression is longer than ${MAX_CRON_LENGTH} characters.`,
      hint: "Use one expression only.",
    });
  }
  if (!first.text.startsWith("@")) return ok(words);

  const at = positionAt(text, first.start);
  if (dialect === "quartz") {
    return err({
      code: "unix-only",
      message: `“${first.text}” doesn't work in Quartz.`,
      hint: "Switch to Unix, or write the fields.",
      ...at,
    });
  }
  const name = first.text.toLowerCase();
  if (name === "@reboot") {
    return err({
      code: "no-schedule",
      message: "@reboot runs when the computer starts, not at a time.",
      hint: "There is nothing to calculate. Use fields or a shortcut such as @daily.",
      ...at,
    });
  }
  const fields = Object.hasOwn(MACROS, name) ? MACROS[name] : undefined;
  if (fields === undefined || words.length > 1) {
    return err({
      code: "unknown-shortcut",
      message:
        fields === undefined
          ? `“${first.text}” is not a shortcut of cron.`
          : `Nothing can follow “${first.text}”.`,
      hint:
        fields === undefined
          ? "Use @hourly, @daily, @weekly, @monthly or @yearly."
          : "Leave out the command.",
      ...at,
    });
  }
  return ok(fields.split(" ").map((field) => ({ ...first, text: field })));
}

/** Which fields the words are, by their number. */
function nameWords(words: readonly Word[], text: string, dialect: CronDialect) {
  const count = words.length;
  if (dialect === "unix" && count === 5) return ok(CRON_FIELDS.slice(1, 6));
  if (count === 6) return ok(CRON_FIELDS.slice(0, 6));
  if (dialect === "quartz" && count === 7) return ok([...CRON_FIELDS]);

  const expected =
    dialect === "unix"
      ? "Cron has 5: minute, hour, day of the month, month and day of the week. A field for seconds may come first."
      : "Quartz has 6: second, minute, hour, day of the month, month and day of the week. A year may follow.";
  let advice = "";
  if (dialect === "quartz" && count === 5) advice = " Switch to Unix if this is for crontab.";
  else if (dialect === "unix" && words.some((word) => word.text.includes("?"))) {
    advice = " Switch to Quartz if this is for Quartz.";
  } else if (dialect === "unix" && count > 6) advice = " Leave out the command.";
  return err({
    code: "wrong-field-count",
    message: `The expression has ${count} ${count === 1 ? "field" : "fields"}.`,
    hint: expected + advice,
    ...positionAt(text, words.at(-1)?.end ?? 0),
  });
}

function checkField(name: CronFieldName, word: Word, text: string, dialect: CronDialect) {
  try {
    const { parts, warnings } = parseField(word.text, name, dialect);
    const field = { text: word.text, parts, values: valuesOf(parts, FIELD_SPECS[name]) };
    return ok(
      field,
      warnings.map(({ offset, ...warning }) => ({
        ...warning,
        ...positionAt(text, word.start + offset),
      })),
    );
  } catch (error) {
    if (!(error instanceof CronError)) throw error;
    const { code, message, hint, offset } = error;
    // The fields of a shortcut are all at its start, but they are never wrong.
    return err({ code, message, hint, ...positionAt(text, word.start + offset) });
  }
}

/** How many days a month needs at least to have the day of a part. */
function shortestMonth(part: CronPart, values: readonly number[]): number {
  if (part.kind === "nearestWeekday") return part.day;
  if (part.kind === "last" || part.kind === "lastNearestWeekday") return part.offset + 1;
  return values[0] ?? 0;
}

/** Builds the expression from fields without errors. Null when one has an error. */
function assemble(checks: readonly CronFieldCheck[], dialect: CronDialect): CronExpression | null {
  const fields: CronExpression["fields"] = {
    second: { text: "", parts: [{ kind: "value", value: 0 }], values: [0] },
    minute: { text: "", parts: [], values: [] },
    hour: { text: "", parts: [], values: [] },
    dayOfMonth: { text: "", parts: [], values: [] },
    month: { text: "", parts: [], values: [] },
    dayOfWeek: { text: "", parts: [], values: [] },
    year: {
      text: "",
      parts: [{ kind: "all", step: 1 }],
      values: valuesOf([{ kind: "all", step: 1 }], FIELD_SPECS.year),
    },
  };
  for (const { name, result } of checks) {
    if (!result.ok) return null;
    fields[name] = result.value;
  }
  return { dialect, fields };
}

/** Problems that only show when the fields are seen together. They go to one of the day fields. */
function checkDays(checks: CronFieldCheck[], text: string, dialect: CronDialect): void {
  const expression = assemble(checks, dialect);
  const dayOfMonth = checks.find((check) => check.name === "dayOfMonth");
  const dayOfWeek = checks.find((check) => check.name === "dayOfWeek");
  if (!expression || !dayOfMonth?.result.ok || !dayOfWeek?.result.ok) return;
  const { fields } = expression;

  if (dialect === "quartz") {
    const open = [fields.dayOfMonth, fields.dayOfWeek].filter(({ text }) => text === "?").length;
    if (open !== 1) {
      dayOfWeek.result = err({
        code: open === 0 ? "both-days" : "no-day",
        message:
          open === 0
            ? "Quartz can't combine a day of the month with a day of the week."
            : "Only one of the two fields for days can be “?”.",
        hint:
          open === 0
            ? "Put ? into the one that doesn't matter."
            : "Use * in one of them for every day.",
        ...positionAt(text, dayOfWeek.start),
      });
      return;
    }
  }

  const either = matchesEitherDay(expression);
  if (either) {
    dayOfWeek.result.warnings.push({
      code: "either-day",
      message:
        "It runs when the day of the month or the day of the week matches, not only when both do.",
      hint: "Cron does that when both fields are set. Use * in one of them if you don't need it.",
      severity: "info",
      ...positionAt(text, dayOfWeek.start),
    });
  }

  const longest = Math.max(...fields.month.values.map((month) => MONTH_LENGTHS[month - 1] ?? 0));
  const needed = Math.min(
    ...fields.dayOfMonth.parts.map((part) => shortestMonth(part, fields.dayOfMonth.values)),
  );
  if (!either && needed > longest) {
    dayOfMonth.result.warnings.push({
      code: "never-runs",
      message: "It never runs: no chosen month has such a day.",
      hint: "Check the day of the month and the month.",
      severity: "warning",
      ...positionAt(text, dayOfMonth.start),
    });
  }
}

/**
 * Reads every field by itself. An error in one field doesn't hide those in others; only when the
 * text can't be split into fields, the whole result is an error.
 */
export function checkCronFields(text: string, dialect: CronDialect): Result<CronFieldCheck[]> {
  const words = readWords(text, dialect);
  if (!words.ok) return words;
  const names = nameWords(words.value, text, dialect);
  if (!names.ok) return names;

  const checks = words.value.flatMap((word, index): CronFieldCheck[] => {
    const name = names.value[index];
    return name ? [{ name, ...word, result: checkField(name, word, text, dialect) }] : [];
  });
  checkDays(checks, text, dialect);
  return ok(checks);
}

/** Reads an expression. The error is the one of the first field that has one. */
export function parseCron(text: string, dialect: CronDialect): Result<CronExpression> {
  const checks = checkCronFields(text, dialect);
  if (!checks.ok) return checks;

  const warnings: ToolError[] = [];
  for (const { result } of checks.value) {
    if (!result.ok) return result;
    warnings.push(...result.warnings);
  }
  const expression = assemble(checks.value, dialect);
  if (!expression) throw new Error("Fields without errors make an expression.");
  return ok(expression, warnings);
}
