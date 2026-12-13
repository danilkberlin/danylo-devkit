"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

import { ARRAY_STRATEGIES, type Settings } from "./settings";

const STRATEGY_LABELS = { lcs: "arraysLcs", key: "arraysKey", index: "arraysIndex" } as const;

/** Options that are typed, so they change with every keystroke. */
export interface TypedOptions {
  key: string;
  ignore: string;
}

interface DiffOptionsFormProps {
  settings: Settings;
  onSettingsChange: (change: Partial<Settings>) => void;
  typed: TypedOptions;
  onTypedChange: (change: Partial<TypedOptions>) => void;
  /** The user is done with typing. */
  onTypedDone: () => void;
}

/** How arrays are compared, and what is left out. */
export function DiffOptionsForm({
  settings,
  onSettingsChange,
  typed,
  onTypedChange,
  onTypedDone,
}: DiffOptionsFormProps) {
  const t = useTranslations("jsonDiff");
  const id = useId();

  return (
    <div
      role="group"
      aria-label={t("options")}
      className="flex flex-wrap items-center gap-x-4 gap-y-2"
    >
      <div className="flex items-center gap-2">
        <Label htmlFor={`${id}-arrays`}>{t("arrays")}</Label>
        <Select
          value={settings.arrays}
          onValueChange={(value) => {
            onSettingsChange({ arrays: ARRAY_STRATEGIES.find((strategy) => strategy === value) });
          }}
        >
          <SelectTrigger id={`${id}-arrays`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ARRAY_STRATEGIES.map((strategy) => (
              <SelectItem key={strategy} value={strategy}>
                {t(STRATEGY_LABELS[strategy])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {settings.arrays === "key" && (
        <div className="flex items-center gap-2">
          <Label htmlFor={`${id}-key`}>{t("key")}</Label>
          <Input
            id={`${id}-key`}
            value={typed.key}
            spellCheck={false}
            autoCapitalize="none"
            className="w-24 font-mono"
            onChange={(event) => {
              onTypedChange({ key: event.target.value });
            }}
            onBlur={onTypedDone}
          />
        </div>
      )}
      <div className="flex items-center gap-2">
        <Switch
          id={`${id}-order`}
          checked={settings.ignoreOrder}
          onCheckedChange={(ignoreOrder) => {
            onSettingsChange({ ignoreOrder });
          }}
        />
        <Label htmlFor={`${id}-order`}>{t("ignoreOrder")}</Label>
      </div>
      <div className="flex min-w-0 flex-1 basis-64 items-center gap-2">
        <Label htmlFor={`${id}-ignore`}>{t("ignore")}</Label>
        <Input
          id={`${id}-ignore`}
          value={typed.ignore}
          placeholder={t("ignorePlaceholder")}
          spellCheck={false}
          autoCapitalize="none"
          className="font-mono"
          onChange={(event) => {
            onTypedChange({ ignore: event.target.value });
          }}
          onBlur={onTypedDone}
        />
      </div>
    </div>
  );
}
