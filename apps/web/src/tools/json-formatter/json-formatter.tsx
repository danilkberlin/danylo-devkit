"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, type Position, problemsOf } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import { formatJson, minifyJson } from "@devkit/tools-json";

import {
  CopyButton,
  DownloadButton,
  ResetButton,
  SampleButton,
  UploadButton,
} from "@/components/tool/actions/buttons";
import { FileDropZone } from "@/components/tool/actions/file-drop-zone";
import { ToolLayout } from "@/components/tool/tool-layout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { PaneName } from "@/components/workspace/split-pane";
import { useCommand } from "@/hooks/use-command";
import { useRunShortcut } from "@/hooks/use-shortcut";
import { useToolInput } from "@/hooks/use-tool-input";
import { useToolSettings } from "@/hooks/use-tool-settings";
import { JSON_FILES } from "@/lib/files";
import { type Run, timed } from "@/lib/timed";

import { INDENTS, type Settings, settingsStore } from "./settings";

const SAMPLE =
  '{"order":{"id":9007199254740993,"total":49.90,"currency":"EUR"},"items":[{"sku":"KB-01","name":"Keyboard","qty":1},{"sku":"CB-07","name":"USB-C cable","qty":2}],"paid":true,"note":null}';

const INDENT_LABELS = { 2: "indent2", 4: "indent4", tab: "indentTab" } as const;

const EDITOR_CLASSES =
  "h-72 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full";

type Mode = "format" | "minify";

export default function JsonFormatter() {
  const t = useTranslations("jsonFormatter");
  const editor = useRef<EditorHandle>(null);
  const { input, setInput, remembered, setRemembered } = useToolInput("json-formatter");
  const settings = useToolSettings(settingsStore);
  const [last, setLast] = useState<{ mode: Mode; run: Run<string> } | null>(null);
  const [pane, setPane] = useState<PaneName>("first");

  const execute = (mode: Mode, { indent, sortKeys }: Settings) => {
    const run = timed(() =>
      mode === "format" ? formatJson(input, { indent, sortKeys }) : minifyJson(input, { sortKeys }),
    );
    setLast({ mode, run });
    editor.current?.setDiagnostics(
      problemsOf(run.result).flatMap(({ line, column = 1, severity, message }) => {
        if (line === undefined) return [];
        const from = offsetAt(input, { line, column });
        return [{ from, to: from + 1, severity, message }];
      }),
    );
    return run.result.ok;
  };

  const start = (mode: Mode) => {
    setPane(execute(mode, settings) ? "second" : "first");
  };

  const changeSettings = (change: Partial<Settings>) => {
    settingsStore.set(change);
    // Keeps the output in line with the settings shown above it.
    if (last) execute(last.mode, settingsStore.get());
  };

  const changeInput = (text: string) => {
    setInput(text);
    setLast(null);
    editor.current?.setDiagnostics([]);
  };

  const openText = (text: string) => {
    // The editor counts every line break as one character; positions must match it.
    changeInput(text.replace(/\r\n?/g, "\n"));
    setPane("first");
  };

  const goTo = (position: Position) => {
    // The editor can't take focus while its pane is hidden.
    flushSync(() => {
      setPane("first");
    });
    editor.current?.goTo(position);
  };

  useRunShortcut(() => {
    start("format");
  }, t("format"));

  useCommand({
    id: "json-formatter.format",
    label: t("formatCommand"),
    run: () => {
      start("format");
    },
  });
  useCommand({
    id: "json-formatter.minify",
    label: t("minifyCommand"),
    run: () => {
      start("minify");
    },
  });

  const output = last?.run.result.ok ? last.run.result.value : "";

  return (
    <ToolLayout
      id="json-formatter"
      toolbar={
        <>
          <Button
            onClick={() => {
              start("format");
            }}
          >
            {t("format")}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              start("minify");
            }}
          >
            {t("minify")}
          </Button>
          <Select
            value={String(settings.indent)}
            onValueChange={(value) => {
              const indent = INDENTS.find((option) => String(option) === value);
              if (indent) changeSettings({ indent });
            }}
          >
            <SelectTrigger aria-label={t("indent")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INDENTS.map((indent) => (
                <SelectItem key={indent} value={String(indent)}>
                  {t(INDENT_LABELS[indent])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-2 px-1">
            <Switch
              id="sort-keys"
              checked={settings.sortKeys}
              onCheckedChange={(sortKeys) => {
                changeSettings({ sortKeys });
              }}
            />
            <Label htmlFor="sort-keys">{t("sortKeys")}</Label>
          </div>
          <SampleButton
            onLoad={() => {
              openText(SAMPLE);
            }}
          />
          <UploadButton accept={JSON_FILES} onText={openText} />
          <CopyButton text={output} />
          <DownloadButton
            text={output}
            filename={last?.mode === "minify" ? "minified.json" : "formatted.json"}
            mimeType="application/json"
          />
          <ResetButton
            disabled={input === "" && !last}
            onReset={() => {
              openText("");
            }}
          />
        </>
      }
      input={{
        label: t("input"),
        content: (
          <FileDropZone accept={JSON_FILES} onText={openText} className="h-full">
            <Editor
              ref={editor}
              aria-label={t("inputLabel")}
              placeholder={t("placeholder")}
              language="json"
              value={input}
              onChange={changeInput}
              className={EDITOR_CLASSES}
            />
          </FileDropZone>
        ),
      }}
      result={{
        label: t("output"),
        content: (
          <Editor
            aria-label={t("outputLabel")}
            language="json"
            value={output}
            readOnly
            className={EDITOR_CLASSES}
          />
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      rememberInput={{ remembered, setRemembered }}
      status={{ run: last?.run ?? null, idle: t("idle"), onSelectPosition: goTo }}
    />
  );
}
