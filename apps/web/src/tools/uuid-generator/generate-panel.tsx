"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useId, useRef, useState } from "react";

import type { Result } from "@devkit/core";
import { Editor } from "@devkit/editor";
import {
  formatUuid,
  generateUuids,
  MAX_UUIDS,
  NAMESPACES,
  nameUuids,
  UUID_STYLES,
  UUID_VERSIONS,
} from "@devkit/tools-security";

import { CopyButton, DownloadButton, ResetButton } from "@/components/tool/actions/buttons";
import { ToolLayout } from "@/components/tool/tool-layout";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import type { PaneName } from "@/components/workspace/split-pane";
import { useCommand } from "@/hooks/use-command";
import { useRunShortcut } from "@/hooks/use-shortcut";
import { useToolSettings } from "@/hooks/use-tool-settings";
import type { Run } from "@/lib/timed";

import { settingsStore } from "./settings";

const NAMESPACE_NAMES = ["dns", "url", "oid", "x500"] as const;
type Namespace = (typeof NAMESPACE_NAMES)[number] | "custom";

/** Options on the left, a list of new UUIDs on the right. */
export function GeneratePanel() {
  const t = useTranslations("uuidGenerator");
  const settings = useToolSettings(settingsStore);
  const { version, style, uppercase } = settings;
  // As typed: it may be empty or too large for a moment.
  const [count, setCount] = useState(String(settings.count));
  const [namespace, setNamespace] = useState<Namespace>("dns");
  const [customNamespace, setCustomNamespace] = useState("");
  const [names, setNames] = useState("");
  const [run, setRun] = useState<Run<string[]> | null>(null);
  const [pane, setPane] = useState<PaneName>("first");
  const runs = useRef(0);

  const generate = async () => {
    const current = ++runs.current;
    const start = performance.now();
    let result: Result<string[]>;
    if (version === 5) {
      result = await nameUuids(
        namespace === "custom" ? customNamespace : NAMESPACES[namespace],
        names,
      );
    } else {
      result = generateUuids(version, count.trim() === "" ? NaN : Number(count));
    }
    if (current !== runs.current) return;
    setRun({ result, durationMs: performance.now() - start });
    setPane(result.ok ? "second" : "first");
  };
  const start = () => {
    void generate();
  };

  /** UUIDs of other options must not stay next to the new options. */
  const clear = () => {
    runs.current++;
    setRun(null);
  };

  useRunShortcut(start, t("generate"));
  useCommand({ id: "uuid-generator.generate", label: t("generateCommand"), run: start });

  const output = run?.result.ok
    ? run.result.value.map((uuid) => formatUuid(uuid, { style, uppercase })).join("\n")
    : "";

  return (
    <ToolLayout
      id="uuid-generator"
      toolbar={
        <>
          <Button onClick={start}>{t("generate")}</Button>
          <CopyButton text={output} />
          <DownloadButton text={output} filename="uuids.txt" mimeType="text/plain" />
          <ResetButton
            disabled={!run && names === "" && customNamespace === ""}
            onReset={() => {
              clear();
              setNames("");
              setCustomNamespace("");
              setCount(String(settings.count));
              setPane("first");
            }}
          />
        </>
      }
      input={{
        label: t("options"),
        content: (
          <div className="flex flex-col gap-5 rounded-lg border p-4 md:h-full md:overflow-y-auto">
            <Field label={t("version")} hint={t(`v${version}Hint`)}>
              {(ids) => (
                <Select
                  value={String(version)}
                  onValueChange={(value) => {
                    settingsStore.set({
                      version: UUID_VERSIONS.find((option) => String(option) === value),
                    });
                    clear();
                  }}
                >
                  <SelectTrigger {...ids} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UUID_VERSIONS.map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        {t(`v${option}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
            {version === 5 ? (
              <>
                <Field label={t("namespace")}>
                  {(ids) => (
                    <Select
                      value={namespace}
                      onValueChange={(value) => {
                        setNamespace(value as Namespace);
                        clear();
                      }}
                    >
                      <SelectTrigger {...ids} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[...NAMESPACE_NAMES, "custom" as const].map((option) => (
                          <SelectItem key={option} value={option}>
                            {t(option)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Field>
                {namespace === "custom" && (
                  <Field label={t("customNamespace")}>
                    {(ids) => (
                      <Input
                        {...ids}
                        value={customNamespace}
                        onChange={(event) => {
                          setCustomNamespace(event.target.value);
                          clear();
                        }}
                        autoComplete="off"
                        spellCheck={false}
                        className="font-mono"
                      />
                    )}
                  </Field>
                )}
                <Field label={t("names")}>
                  {(ids) => (
                    <Textarea
                      {...ids}
                      value={names}
                      onChange={(event) => {
                        setNames(event.target.value);
                        clear();
                      }}
                      placeholder={t("namesPlaceholder")}
                      autoCapitalize="off"
                      spellCheck={false}
                      className="max-h-56 min-h-24 font-mono"
                    />
                  )}
                </Field>
              </>
            ) : (
              <Field label={t("count")} hint={t("countHint", { max: MAX_UUIDS })}>
                {(ids) => (
                  <Input
                    {...ids}
                    type="number"
                    min={1}
                    max={MAX_UUIDS}
                    value={count}
                    onChange={(event) => {
                      const { value } = event.target;
                      setCount(value);
                      const number = Number(value);
                      if (Number.isInteger(number) && number >= 1 && number <= MAX_UUIDS) {
                        settingsStore.set({ count: number });
                      }
                    }}
                  />
                )}
              </Field>
            )}
            <Field label={t("style")}>
              {(ids) => (
                <Select
                  value={style}
                  onValueChange={(value) => {
                    settingsStore.set({ style: UUID_STYLES.find((option) => option === value) });
                  }}
                >
                  <SelectTrigger {...ids} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UUID_STYLES.map((option) => (
                      <SelectItem key={option} value={option}>
                        {t(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
            <div className="flex items-center gap-2">
              <Switch
                id="uuid-uppercase"
                checked={uppercase}
                onCheckedChange={(next) => {
                  settingsStore.set({ uppercase: next });
                }}
              />
              <Label htmlFor="uuid-uppercase">{t("uppercase")}</Label>
            </div>
          </div>
        ),
      }}
      result={{
        label: t("uuids"),
        content: (
          <Editor
            aria-label={t("uuidsLabel")}
            value={output}
            readOnly
            className="h-96 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full"
          />
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      status={{ run, idle: t("generateIdle") }}
    />
  );
}

/** A label, a control and an optional explanation, connected for screen readers. */
function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (ids: { id: string; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  const hintId = useId();

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children({ id, "aria-describedby": hint ? hintId : undefined })}
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
