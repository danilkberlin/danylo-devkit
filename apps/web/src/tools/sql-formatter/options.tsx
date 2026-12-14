"use client";

import { useTranslations } from "next-intl";

import { dialectName, SQL_DIALECTS } from "@devkit/tools-sql";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

import { INDENTS, KEYWORD_CASES, type Settings } from "./settings";

const INDENT_LABELS = { 2: "indent2", 4: "indent4", tab: "indentTab" } as const;
const CASE_LABELS = { preserve: "casePreserve", upper: "caseUpper", lower: "caseLower" } as const;

interface SqlOptionsProps {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
}

export function SqlOptions({ settings, onChange }: SqlOptionsProps) {
  const t = useTranslations("sqlFormatter");

  return (
    <>
      <Choice
        label={t("dialect")}
        value={settings.dialect}
        options={SQL_DIALECTS}
        name={dialectName}
        onChange={(dialect) => {
          onChange({ dialect });
        }}
      />
      <Choice
        label={t("indent")}
        value={settings.indent}
        options={INDENTS}
        name={(indent) => t(INDENT_LABELS[indent])}
        onChange={(indent) => {
          onChange({ indent });
        }}
      />
      <Choice
        label={t("keywordCase")}
        value={settings.keywordCase}
        options={KEYWORD_CASES}
        name={(keywordCase) => t(CASE_LABELS[keywordCase])}
        onChange={(keywordCase) => {
          onChange({ keywordCase });
        }}
      />
      <div className="flex items-center gap-2 px-1">
        <Switch
          id="strip-comments"
          checked={settings.stripComments}
          onCheckedChange={(stripComments) => {
            onChange({ stripComments });
          }}
        />
        <Label htmlFor="strip-comments">{t("stripComments")}</Label>
      </div>
    </>
  );
}

interface ChoiceProps<T extends string | number> {
  label: string;
  value: T;
  options: readonly T[];
  name: (option: T) => string;
  onChange: (option: T) => void;
}

function Choice<T extends string | number>({
  label,
  value,
  options,
  name,
  onChange,
}: ChoiceProps<T>) {
  return (
    <Select
      value={String(value)}
      onValueChange={(next) => {
        const option = options.find((candidate) => String(candidate) === next);
        if (option !== undefined) onChange(option);
      }}
    >
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={String(option)}>
            {name(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
