"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import { Choice } from "@/components/tool/choice";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import { MAX_DISTINCT, MIN_SAMPLES, type Settings } from "./settings";

const SWITCHES = ["formats", "tuples", "additionalProperties", "enums"] as const;

interface SchemaOptionsProps {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
  title: string;
  onTitleChange: (title: string) => void;
}

/** What the generated schema contains. */
export function SchemaOptions({ settings, onChange, title, onTitleChange }: SchemaOptionsProps) {
  const t = useTranslations("jsonSchema");
  const id = useId();

  return (
    <div
      role="group"
      aria-label={t("options")}
      className="flex w-full flex-wrap items-center gap-x-4 gap-y-2"
    >
      <div className="flex items-center gap-2">
        <Label htmlFor={`${id}-title`}>{t("title")}</Label>
        <Input
          id={`${id}-title`}
          value={title}
          placeholder={t("titlePlaceholder")}
          autoComplete="off"
          className="w-28"
          onChange={(event) => {
            onTitleChange(event.target.value);
          }}
        />
      </div>
      {SWITCHES.map((name) => (
        <div key={name} className="flex items-center gap-2">
          <Switch
            id={`${id}-${name}`}
            checked={settings[name]}
            onCheckedChange={(checked) => {
              onChange({ [name]: checked });
            }}
          />
          <Label htmlFor={`${id}-${name}`}>{t(name)}</Label>
        </div>
      ))}
      {settings.enums && (
        <div className="flex flex-wrap items-center gap-2">
          <Choice
            label={t("minSamples")}
            value={settings.minSamples}
            options={MIN_SAMPLES}
            name={(count) => t("minSamplesOption", { count })}
            onChange={(minSamples) => {
              onChange({ minSamples });
            }}
          />
          <Choice
            label={t("maxDistinct")}
            value={settings.maxDistinct}
            options={MAX_DISTINCT}
            name={(count) => t("maxDistinctOption", { count })}
            onChange={(maxDistinct) => {
              onChange({ maxDistinct });
            }}
          />
        </div>
      )}
    </div>
  );
}
