"use client";

import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";

import {
  checkCronFields,
  CRON_DIALECTS,
  CRON_FIELDS,
  type CronDialect,
  type CronExpression,
  type CronFieldName,
  describeCron,
  parseCron,
  setCronField,
} from "@devkit/tools-devops";

import { CopyButton, ResetButton, SampleButton } from "@/components/tool/actions/buttons";
import { Choice } from "@/components/tool/choice";
import { Field } from "@/components/tool/field";
import { Problem } from "@/components/tool/status-panel";
import { TimeZoneSelect } from "@/components/tool/time-zone-select";
import { ToolLayout } from "@/components/tool/tool-layout";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PaneName } from "@/components/workspace/split-pane";
import { useToolInput } from "@/hooks/use-tool-input";
import { useToolSettings } from "@/hooks/use-tool-settings";
import { resolveTimeZone } from "@/lib/time-zone";
import { type Run, timed } from "@/lib/timed";

import { ExpressionInput } from "./expression-input";
import { FieldBuilder } from "./field-builder";
import { NextRuns } from "./next-runs";
import { findPreset, PRESET_NAMES, type PresetName, PRESETS } from "./presets";
import { RUN_COUNTS, settingsStore } from "./settings";

const ID = "cron-parser";

const BUILDER_FIELDS: Readonly<Record<CronDialect, readonly CronFieldName[]>> = {
  unix: CRON_FIELDS.filter((name) => name !== "year"),
  quartz: CRON_FIELDS,
};

/** What the builder shows before there is an expression, and for fields that were left out. */
function readForBuilder(input: string, dialect: CronDialect) {
  const text = input.trim() === "" ? PRESETS.everyMinute[dialect] : input;
  const checks = checkCronFields(text, dialect);
  if (!checks.ok) return null;
  // Any valid expression without them says what it means to leave them out.
  const defaults = parseCron(PRESETS.everyMinute[dialect], dialect);
  if (!defaults.ok) return null;
  return (name: CronFieldName) =>
    checks.value.find((check) => check.name === name)?.result ?? {
      ok: true as const,
      value: defaults.value.fields[name],
      warnings: [],
    };
}

export default function CronParser() {
  const t = useTranslations("cronParser");
  const { dialect, timeZone: savedTimeZone, count } = useToolSettings(settingsStore);
  const timeZone = resolveTimeZone(savedTimeZone);
  const { input, setInput, ...rememberInput } = useToolInput(ID);
  const [field, setField] = useState<CronFieldName>("minute");
  const [pane, setPane] = useState<PaneName>("first");
  const expressionInput = useRef<HTMLInputElement>(null);

  // The text is the only state of the expression: the builder reads it and writes it.
  const run = useMemo<Run<CronExpression> | null>(
    () => (input.trim() === "" ? null : timed(() => parseCron(input, dialect))),
    [input, dialect],
  );
  const checks = useMemo(() => checkCronFields(input, dialect), [input, dialect]);
  const readField = useMemo(() => readForBuilder(input, dialect), [input, dialect]);
  const expression = run?.result.ok ? run.result.value : null;

  const fields = BUILDER_FIELDS[dialect];
  const activeField = fields.includes(field) ? field : "minute";
  const preset = findPreset(input, dialect);

  return (
    <ToolLayout
      id={ID}
      toolbar={
        <>
          <Choice
            label={t("dialect")}
            value={dialect}
            options={CRON_DIALECTS}
            name={(option) => t(option)}
            onChange={(next) => {
              settingsStore.set({ dialect: next });
              // Other expressions stay as they are: the same text can mean something else.
              if (preset) setInput(PRESETS[preset][next]);
            }}
          />
          <TimeZoneSelect
            value={savedTimeZone}
            onChange={(next) => {
              settingsStore.set({ timeZone: next });
            }}
          />
          <Choice
            label={t("count")}
            value={count}
            options={RUN_COUNTS}
            name={(option) => t("countOption", { count: option })}
            onChange={(next) => {
              settingsStore.set({ count: next });
            }}
          />
          <SampleButton
            onLoad={() => {
              setInput(PRESETS.officeHours[dialect]);
              setPane("second");
            }}
          />
          <CopyButton text={input.trim()} label={t("copyExpression")} />
          <ResetButton
            disabled={input === ""}
            onReset={() => {
              setInput("");
              setField("minute");
              setPane("first");
            }}
          />
        </>
      }
      input={{
        label: t("input"),
        content: (
          <div className="flex flex-col gap-5 rounded-lg border p-4 md:h-full md:overflow-y-auto">
            <div className="flex flex-col gap-2">
              <Field label={t("inputLabel")} hint={t(`${dialect}Hint`)}>
                {(ids) => (
                  <ExpressionInput
                    {...ids}
                    ref={expressionInput}
                    value={input}
                    onValueChange={setInput}
                    checks={checks.ok ? checks.value : []}
                    activeField={activeField}
                    onFieldChange={setField}
                    placeholder={PRESETS.weekdays[dialect]}
                    aria-invalid={run?.result.ok === false}
                  />
                )}
              </Field>
              {expression && (
                <p data-testid="description" className="font-medium">
                  {describeCron(expression)}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span aria-hidden="true" className="font-medium">
                {t("preset")}
              </span>
              <Choice<PresetName | "none">
                label={t("preset")}
                value={preset ?? "none"}
                options={preset ? PRESET_NAMES : ["none", ...PRESET_NAMES]}
                name={(name) => t(`presets.${name}`)}
                onChange={(name) => {
                  if (name !== "none") setInput(PRESETS[name][dialect]);
                }}
              />
            </div>
            {readField ? (
              <Tabs
                value={activeField}
                onValueChange={(next) => {
                  setField(fields.find((name) => name === next) ?? "minute");
                }}
              >
                <TabsList
                  aria-label={t("builder")}
                  className="flex-wrap group-data-horizontal/tabs:h-auto"
                >
                  {fields.map((name) => (
                    <TabsTrigger
                      key={name}
                      value={name}
                      className={readField(name).ok ? "h-7" : "h-7 text-destructive!"}
                    >
                      {t(`fields.${name}`)}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {fields.map((name) => {
                  const result = readField(name);
                  return (
                    <TabsContent key={name} value={name} className="flex flex-col gap-3 pt-2">
                      {!result.ok && <Problem problem={result.error} />}
                      <FieldBuilder
                        name={name}
                        dialect={dialect}
                        field={result.ok ? result.value : null}
                        onChange={(value) => {
                          const next = setCronField(input, name, value, dialect);
                          if (next !== null) setInput(next);
                        }}
                      />
                    </TabsContent>
                  );
                })}
              </Tabs>
            ) : (
              <div className="flex flex-col items-start gap-2 text-sm">
                <p className="text-muted-foreground">{t("unreadable")}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setInput(PRESETS.everyMinute[dialect]);
                  }}
                >
                  {t("startOver")}
                </Button>
              </div>
            )}
          </div>
        ),
      }}
      result={{
        label: t("result"),
        content: (
          <div className="rounded-lg border p-4 md:h-full md:overflow-y-auto">
            {expression ? (
              <NextRuns expression={expression} timeZone={timeZone} count={count} />
            ) : (
              <p className="text-muted-foreground">{t("empty")}</p>
            )}
          </div>
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      rememberInput={rememberInput}
      status={{
        run,
        idle: t("idle"),
        onSelectPosition: ({ column }) => {
          const offset = column - 1;
          const wrong = checks.ok
            ? checks.value.find(({ start, end }) => start <= offset && offset <= end)
            : undefined;
          if (wrong) setField(wrong.name);
          setPane("first");
          // After the pane is shown: hidden fields can't have the focus.
          requestAnimationFrame(() => {
            expressionInput.current?.focus();
            expressionInput.current?.setSelectionRange(offset, offset);
          });
        },
      }}
    />
  );
}
