"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import { Choice } from "@/components/tool/choice";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import { DECLARATIONS, JAVA_STYLES, NAMINGS, type Settings, TARGETS } from "./settings";

const TARGET_LABELS = {
  typescript: "targetTypescript",
  zod: "targetZod",
  python: "targetPython",
  php: "targetPhp",
  java: "targetJava",
} as const;
const NAMING_LABELS = { snake: "namingSnake", camel: "namingCamel" } as const;
const JAVA_STYLE_LABELS = { record: "javaRecord", class: "javaClass" } as const;
const DECLARATION_LABELS = {
  interface: "declarationInterface",
  type: "declarationType",
} as const;

interface TypesOptionsProps {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
  rootName: string;
  onRootNameChange: (rootName: string) => void;
}

export function TypesOptions({
  settings,
  onChange,
  rootName,
  onRootNameChange,
}: TypesOptionsProps) {
  const t = useTranslations("jsonToTypes");
  const id = useId();

  return (
    <>
      <Choice
        label={t("target")}
        value={settings.target}
        options={TARGETS}
        name={(target) => t(TARGET_LABELS[target])}
        onChange={(target) => {
          onChange({ target });
        }}
      />
      {settings.target === "typescript" && (
        <Choice
          label={t("declaration")}
          value={settings.declaration}
          options={DECLARATIONS}
          name={(declaration) => t(DECLARATION_LABELS[declaration])}
          onChange={(declaration) => {
            onChange({ declaration });
          }}
        />
      )}
      {settings.target === "python" && (
        <Choice
          label={t("naming")}
          value={settings.pythonNaming}
          options={NAMINGS}
          name={(naming) => t(NAMING_LABELS[naming])}
          onChange={(pythonNaming) => {
            onChange({ pythonNaming });
          }}
        />
      )}
      {settings.target === "php" && (
        <Choice
          label={t("naming")}
          value={settings.phpNaming}
          options={NAMINGS}
          name={(naming) => t(NAMING_LABELS[naming])}
          onChange={(phpNaming) => {
            onChange({ phpNaming });
          }}
        />
      )}
      {settings.target === "java" && (
        <Choice
          label={t("declaration")}
          value={settings.javaStyle}
          options={JAVA_STYLES}
          name={(style) => t(JAVA_STYLE_LABELS[style])}
          onChange={(javaStyle) => {
            onChange({ javaStyle });
          }}
        />
      )}
      <div className="flex items-center gap-2 px-1">
        <Label htmlFor={`${id}-name`}>{t("rootName")}</Label>
        <Input
          id={`${id}-name`}
          value={rootName}
          placeholder={t("rootNamePlaceholder")}
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          className="w-28 font-mono"
          onChange={(event) => {
            onRootNameChange(event.target.value);
          }}
        />
      </div>
      {(settings.target === "typescript" || settings.target === "zod") && (
        <div className="flex items-center gap-2 px-1">
          <Switch
            id={`${id}-exported`}
            checked={settings.exported}
            onCheckedChange={(exported) => {
              onChange({ exported });
            }}
          />
          <Label htmlFor={`${id}-exported`}>{t("exported")}</Label>
        </div>
      )}
      {settings.target === "java" && (
        <div className="flex items-center gap-2 px-1">
          <Switch
            id={`${id}-jackson`}
            checked={settings.jackson}
            onCheckedChange={(jackson) => {
              onChange({ jackson });
            }}
          />
          <Label htmlFor={`${id}-jackson`}>{t("jackson")}</Label>
        </div>
      )}
      <div className="flex items-center gap-2 px-1">
        <Switch
          id={`${id}-null`}
          checked={settings.nullAsMissing}
          onCheckedChange={(nullAsMissing) => {
            onChange({ nullAsMissing });
          }}
        />
        <Label htmlFor={`${id}-null`}>{t("nullAsMissing")}</Label>
      </div>
    </>
  );
}
