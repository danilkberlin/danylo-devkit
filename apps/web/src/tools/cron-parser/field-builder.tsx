"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";

import {
  type CronDialect,
  type CronField,
  cronFieldLimits,
  type CronFieldName,
  type CronPart,
  writeCronField,
} from "@devkit/tools-devops";

import { Choice } from "@/components/tool/choice";
import { Button } from "@/components/ui/button";

import { type FieldMode, modeOf, modesOf, moveRange, startMode, toggleValue } from "./field-mode";

const numbers = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** The options of a list, with the current value also when it is an unusual one. */
const withCurrent = (options: readonly number[], ...current: readonly number[]) =>
  [...new Set([...options, ...current])].sort((a, b) => a - b);

/** How many years the list offers. */
const YEARS = 10;

interface FieldBuilderProps {
  name: CronFieldName;
  dialect: CronDialect;
  /** Null when the field has an error. Choosing a mode replaces it. */
  field: CronField | null;
  onChange: (value: string) => void;
}

/** Builds one field of an expression from lists and buttons. */
export function FieldBuilder({ name, dialect, field, onChange }: FieldBuilderProps) {
  const t = useTranslations("cronParser");
  const format = useFormatter();
  const currentYear = useNow().getFullYear();
  const { min, max } = cronFieldLimits(name);

  const parts = field?.parts ?? [];
  const values = field?.values ?? [];
  const [part] = parts;
  const mode = modeOf({ parts });
  const modes = modesOf(name, dialect);

  const change = (next: readonly CronPart[]) => {
    onChange(writeCronField(next, name, dialect));
  };

  const valueName = (value: number): string => {
    if (name === "month") {
      return format.dateTime(Date.UTC(2026, value - 1, 1), { month: "short", timeZone: "UTC" });
    }
    if (name === "dayOfWeek") {
      // 4 January 2026 is a Sunday.
      return format.dateTime(Date.UTC(2026, 0, 4 + value), { weekday: "short", timeZone: "UTC" });
    }
    return String(value);
  };

  // Weeks start on Monday here, as in the description of the expression.
  const options = name === "dayOfWeek" ? [1, 2, 3, 4, 5, 6, 0] : numbers(min, max);

  const choice = (
    label: string,
    value: number,
    list: readonly number[],
    onValue: (value: number) => void,
    text: (value: number) => string = valueName,
  ) => (
    <div className="flex items-center gap-2 text-sm">
      <span aria-hidden="true">{label}</span>
      <Choice label={label} value={value} options={list} name={text} onChange={onValue} />
    </div>
  );

  const step = (current: Extract<CronPart, { kind: "all" | "range" }>, from: number) =>
    choice(
      t("stepLabel"),
      current.step,
      withCurrent(numbers(from, Math.min(30, max - min)), current.step),
      (next) => {
        change([{ ...current, step: next }]);
      },
      (count) => t("stepCount", { count, unit: name }),
    );

  const controls = () => {
    if (mode === "custom") return <p className="text-muted-foreground">{t("customHint")}</p>;
    if (mode === "values") {
      const offered =
        name === "year"
          ? withCurrent(numbers(currentYear, currentYear + YEARS - 1), ...values)
          : options;
      const wide = name === "month" || name === "dayOfWeek" || name === "year";
      return (
        <div
          role="group"
          aria-label={t("valuesLabel")}
          className={
            wide
              ? "grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-1"
              : "grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1"
          }
        >
          {offered.map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={values.includes(value) ? "default" : "outline"}
              aria-pressed={values.includes(value)}
              className="px-0 tabular-nums"
              onClick={() => {
                change(toggleValue(values, value));
              }}
            >
              {valueName(value)}
            </Button>
          ))}
        </div>
      );
    }
    switch (part?.kind) {
      case "all":
        return mode === "step" ? step(part, 2) : null;
      case "range":
        return (
          <>
            {choice(t("from"), part.from, options, (from) => {
              change([moveRange(part, { from }, name, dialect)]);
            })}
            {choice(t("to"), part.to, options, (to) => {
              change([moveRange(part, { to }, name, dialect)]);
            })}
            {step(part, 1)}
          </>
        );
      case "unspecified":
        return <p className="text-muted-foreground">{t("unspecifiedHint")}</p>;
      case "last":
      case "lastNearestWeekday":
        return choice(
          t("offsetLabel"),
          part.offset,
          numbers(0, 30),
          (offset) => {
            change([{ ...part, offset }]);
          },
          String,
        );
      case "nearestWeekday":
        return choice(t("dayLabel"), part.day, options, (day) => {
          change([{ ...part, day }]);
        });
      case "lastWeekday":
        return choice(t("weekdayLabel"), part.weekday, options, (weekday) => {
          change([{ ...part, weekday }]);
        });
      case "nthWeekday":
        return (
          <>
            {choice(
              t("nthLabel"),
              part.nth,
              numbers(1, 5),
              (nth) => {
                change([{ ...part, nth }]);
              },
              (nth) => t("nth", { nth }),
            )}
            {choice(t("weekdayLabel"), part.weekday, options, (weekday) => {
              change([{ ...part, weekday }]);
            })}
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      <Choice<FieldMode>
        label={t("modeLabel")}
        value={mode}
        options={mode === "custom" ? ["custom", ...modes] : modes}
        name={(option) => t(`mode.${option}`, { unit: name })}
        onChange={(next) => {
          if (next !== "custom") change(startMode(next, name, values, currentYear));
        }}
      />
      <div className="flex w-full flex-wrap gap-3 [&>[role=group]]:w-full">{controls()}</div>
      {name === "second" && dialect === "unix" && (
        <p className="text-muted-foreground">{t("secondsHint")}</p>
      )}
    </div>
  );
}
