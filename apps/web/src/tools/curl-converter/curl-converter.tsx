"use client";

import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, type Position, problemsOf, type Result } from "@devkit/core";
import { Editor, type EditorHandle, type EditorLanguage } from "@devkit/editor";
import { CODE_TARGETS, type CodeTarget, generateCode, parseCurl } from "@devkit/tools-http";

import {
  CopyButton,
  DownloadButton,
  ResetButton,
  SampleButton,
} from "@/components/tool/actions/buttons";
import { ToolLayout } from "@/components/tool/tool-layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PaneName } from "@/components/workspace/split-pane";
import { useToolInput } from "@/hooks/use-tool-input";
import { useToolSettings } from "@/hooks/use-tool-settings";
import { type Run, timed } from "@/lib/timed";

import { SAMPLE } from "./sample";
import { settingsStore } from "./settings";
import { WarningList } from "./warning-list";

const ID = "curl-converter";

const OUTPUTS = {
  fetch: { filename: "request.mjs", language: "javascript" },
  python: { filename: "request.py", language: "python" },
  php: { filename: "request.php", language: "php" },
  go: { filename: "main.go", language: "go" },
  java: { filename: "Main.java", language: "java" },
} as const satisfies Record<CodeTarget, { filename: string; language: EditorLanguage }>;

const EDITOR_CLASSES =
  "overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50";

/** The status line shows only errors: the warnings are next to the code. */
const withoutWarnings = <T,>(result: Result<T>): Result<T> =>
  result.ok ? { ...result, warnings: [] } : result;

export default function CurlConverter() {
  const t = useTranslations("curlConverter");
  const { input, setInput, ...rememberInput } = useToolInput(ID);
  const { target } = useToolSettings(settingsStore);
  const [pane, setPane] = useState<PaneName>("first");
  const editor = useRef<EditorHandle>(null);

  // Reading a command takes far less than a millisecond: the code follows every key.
  const run = useMemo<Run<string> | null>(() => {
    if (input.trim() === "") return null;
    return timed(() => {
      const parsed = parseCurl(input);
      return parsed.ok ? { ...parsed, value: generateCode(parsed.value, target) } : parsed;
    });
  }, [input, target]);

  const warnings = run?.result.ok ? run.result.warnings : [];
  const output = run?.result.ok ? run.result.value : "";

  const changeInput = (text: string) => {
    setInput(text);
    const problems = text.trim() === "" ? [] : problemsOf(parseCurl(text));
    editor.current?.setDiagnostics(
      problems.flatMap(({ line, column = 1, severity, message }) => {
        if (line === undefined) return [];
        const from = offsetAt(text, { line, column });
        return [{ from, to: from + 1, severity, message }];
      }),
    );
  };

  const goTo = (position: Position) => {
    // The editor can't take focus while its pane is hidden.
    flushSync(() => {
      setPane("first");
    });
    editor.current?.goTo(position);
  };

  return (
    <ToolLayout
      id={ID}
      toolbar={
        <>
          <SampleButton
            onLoad={() => {
              changeInput(SAMPLE);
              setPane("second");
            }}
          />
          <CopyButton text={output} />
          <DownloadButton text={output} filename={OUTPUTS[target].filename} />
          <ResetButton
            disabled={input === ""}
            onReset={() => {
              changeInput("");
              setPane("first");
            }}
          />
        </>
      }
      input={{
        label: t("input"),
        content: (
          <div className="flex h-full flex-col gap-2">
            <h2 className="text-sm font-medium max-md:sr-only">{t("input")}</h2>
            <Editor
              ref={editor}
              aria-label={t("inputLabel")}
              placeholder={t("placeholder")}
              value={input}
              onChange={changeInput}
              wrap
              className={`${EDITOR_CLASSES} h-72 md:h-auto md:min-h-0 md:flex-1`}
            />
          </div>
        ),
      }}
      result={{
        label: t("output"),
        content: (
          <Tabs
            value={target}
            onValueChange={(next) => {
              const found = CODE_TARGETS.find((known) => known === next);
              if (found) settingsStore.set({ target: found });
            }}
            className="h-full gap-2"
          >
            <TabsList
              aria-label={t("target")}
              className="flex-wrap group-data-horizontal/tabs:h-auto"
            >
              {CODE_TARGETS.map((name) => (
                <TabsTrigger key={name} value={name} className="h-7">
                  {t(`targets.${name}`)}
                </TabsTrigger>
              ))}
            </TabsList>
            {/* One panel for all languages, so that the editor stays as it is. */}
            <TabsContent value={target} className="flex min-h-0 flex-1 flex-col gap-2">
              <WarningList warnings={warnings} onSelectPosition={goTo} />
              <Editor
                aria-label={t("outputLabel")}
                language={OUTPUTS[target].language}
                value={output}
                readOnly
                className={`${EDITOR_CLASSES} h-72 md:h-auto md:min-h-0 md:flex-1`}
              />
            </TabsContent>
          </Tabs>
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      rememberInput={rememberInput}
      status={{
        run: run && { ...run, result: withoutWarnings(run.result) },
        idle: t("idle"),
        onSelectPosition: goTo,
      }}
    />
  );
}
