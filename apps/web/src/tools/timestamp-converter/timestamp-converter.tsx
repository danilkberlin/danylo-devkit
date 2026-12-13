"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { type ParsedTime, parseTime, type ParseTimeOptions, toLocalIso } from "@devkit/tools-utils";

import { ResetButton, SampleButton } from "@/components/tool/actions/buttons";
import { Field } from "@/components/tool/field";
import { TimeZoneSelect } from "@/components/tool/time-zone-select";
import { ToolLayout } from "@/components/tool/tool-layout";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PaneName } from "@/components/workspace/split-pane";
import { useToolSettings } from "@/hooks/use-tool-settings";
import { resolveTimeZone } from "@/lib/time-zone";
import { type Run, timed } from "@/lib/timed";

import { CurrentTime } from "./current-time";
import { settingsStore } from "./settings";
import { TimeDetails } from "./time-details";

const SAMPLE = "1700000000123";

const UNITS = ["auto", "s", "ms", "us", "ns"] as const;
type Unit = NonNullable<ParseTimeOptions["unit"]>;

export default function TimestampConverter() {
  const t = useTranslations("timestampConverter");
  const settings = useToolSettings(settingsStore);
  const timeZone = resolveTimeZone(settings.timeZone);
  const [input, setInput] = useState("");
  const [unit, setUnit] = useState<Unit>("auto");
  const [pane, setPane] = useState<PaneName>("first");

  // Derived, because the time zone also changes from outside: in another tab, for example.
  const run = useMemo<Run<ParsedTime> | null>(
    () => (input.trim() === "" ? null : timed(() => parseTime(input, { timeZone, unit }))),
    [input, timeZone, unit],
  );

  const time = run?.result.ok ? run.result.value : null;
  // Browsers leave out seconds that are 0. The same spelling keeps React from setting the
  // value again while the user is typing in the picker.
  const picked = time ? toLocalIso(time.ns, timeZone).replace(/:00$/, "") : "";

  return (
    <ToolLayout
      id="timestamp-converter"
      toolbar={
        <>
          <TimeZoneSelect
            value={settings.timeZone}
            onChange={(next) => {
              settingsStore.set({ timeZone: next });
            }}
          />
          <SampleButton
            onLoad={() => {
              setUnit("auto");
              setInput(SAMPLE);
              setPane("second");
            }}
          />
          <ResetButton
            disabled={input === "" && unit === "auto"}
            onReset={() => {
              setUnit("auto");
              setInput("");
              setPane("first");
            }}
          />
        </>
      }
      input={{
        label: t("input"),
        content: (
          <div className="flex flex-col gap-5 rounded-lg border p-4 md:h-full md:overflow-y-auto">
            <Field label={t("inputLabel")} hint={t("inputHint")}>
              {(ids) => (
                <Input
                  {...ids}
                  value={input}
                  onChange={(event) => {
                    setInput(event.target.value);
                  }}
                  placeholder={t("inputPlaceholder")}
                  aria-invalid={run?.result.ok === false}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className="font-mono"
                />
              )}
            </Field>
            <Field label={t("unit")}>
              {(ids) => (
                <Select
                  value={unit}
                  onValueChange={(value) => {
                    setUnit(UNITS.find((option) => option === value) ?? "auto");
                  }}
                >
                  <SelectTrigger {...ids} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {t(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
            <Field label={t("picker")} hint={t("pickerHint", { timeZone })}>
              {(ids) => (
                <Input
                  {...ids}
                  type="datetime-local"
                  step={1}
                  // Date pickers know only the years from 1 to 9999.
                  value={/^\d{4}-/.test(picked) ? picked : ""}
                  onChange={(event) => {
                    // Empty while a part of the date is missing.
                    if (event.target.value !== "") setInput(event.target.value);
                  }}
                />
              )}
            </Field>
            <CurrentTime
              onUse={(seconds) => {
                setUnit("auto");
                setInput(seconds);
              }}
            />
          </div>
        ),
      }}
      result={{
        label: t("result"),
        content: (
          <div className="rounded-lg border p-4 md:h-full md:overflow-y-auto">
            {time ? (
              <TimeDetails time={time} timeZone={timeZone} />
            ) : (
              <p className="text-muted-foreground">{t("empty")}</p>
            )}
          </div>
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      status={{ run, idle: t("idle") }}
    />
  );
}
