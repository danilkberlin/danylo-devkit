"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, type Position, problemsOf } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";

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
import type { PaneName } from "@/components/workspace/split-pane";
import { useCommand } from "@/hooks/use-command";
import { useRunShortcut } from "@/hooks/use-shortcut";
import { useTaskRunner } from "@/hooks/use-task-runner";
import { useToolInput } from "@/hooks/use-tool-input";
import { useToolSettings } from "@/hooks/use-tool-settings";
import { SQL_FILES } from "@/lib/files";
import { type Run, timed } from "@/lib/timed";

import { execute, type Mode, type Request, WORKER_THRESHOLD } from "./execute";
import { SqlOptions } from "./options";
import { SAMPLE } from "./sample";
import { type Settings, settingsStore } from "./settings";
import type { FormatterTasks } from "./worker";

const EDITOR_CLASSES =
  "h-72 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full";

export default function SqlFormatter() {
  const t = useTranslations("sqlFormatter");
  const editor = useRef<EditorHandle>(null);
  const { input, setInput, remembered, setRemembered } = useToolInput("sql-formatter");
  const settings = useToolSettings(settingsStore);
  const [last, setLast] = useState<{ mode: Mode; run: Run<string> } | null>(null);
  const [pane, setPane] = useState<PaneName>("first");

  const { run, cancel, progress } = useTaskRunner<FormatterTasks>(
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  // Counts runs and changes of the input: results of earlier ones are out of date.
  const version = useRef(0);
  // The last or running operation on this input.
  const mode = useRef<Mode | null>(null);

  const show = (shownMode: Mode, finished: Run<string>) => {
    setLast({ mode: shownMode, run: finished });
    editor.current?.setDiagnostics(
      problemsOf(finished.result).flatMap(({ line, column = 1, severity, message }) => {
        if (line === undefined) return [];
        const from = offsetAt(input, { line, column });
        return [{ from, to: from + 1, severity, message }];
      }),
    );
    return finished.result.ok;
  };

  /** Runs the tool. `onDone` gets whether it worked, unless something newer happened. */
  const runTool = (nextMode: Mode, options: Settings, onDone?: (ok: boolean) => void) => {
    const current = ++version.current;
    mode.current = nextMode;
    cancel();
    const request: Request = { ...options, mode: nextMode, text: input };
    if (input.length <= WORKER_THRESHOLD) {
      const ok = show(
        nextMode,
        timed(() => execute(request)),
      );
      onDone?.(ok);
      return;
    }
    void run("execute", request).then((finished) => {
      if (current !== version.current) return;
      const ok = show(nextMode, finished);
      onDone?.(ok);
    });
  };

  const start = (nextMode: Mode) => {
    runTool(nextMode, settings, (ok) => {
      setPane(ok ? "second" : "first");
    });
  };

  const changeSettings = (change: Partial<Settings>) => {
    settingsStore.set(change);
    // Keeps the output in line with the settings shown above it.
    if (mode.current) runTool(mode.current, settingsStore.get());
  };

  const changeInput = (text: string) => {
    version.current++;
    mode.current = null;
    cancel();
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
    id: "sql-formatter.format",
    label: t("formatCommand"),
    run: () => {
      start("format");
    },
  });
  useCommand({
    id: "sql-formatter.minify",
    label: t("minifyCommand"),
    run: () => {
      start("minify");
    },
  });

  const output = last?.run.result.ok ? last.run.result.value : "";

  return (
    <ToolLayout
      id="sql-formatter"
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
          <SqlOptions settings={settings} onChange={changeSettings} />
          <SampleButton
            onLoad={() => {
              openText(SAMPLE);
            }}
          />
          <UploadButton accept={SQL_FILES} onText={openText} />
          <CopyButton text={output} />
          <DownloadButton
            text={output}
            filename={last?.mode === "minify" ? "minified.sql" : "formatted.sql"}
            mimeType="application/sql"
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
          <FileDropZone accept={SQL_FILES} onText={openText} className="h-full">
            <Editor
              ref={editor}
              aria-label={t("inputLabel")}
              placeholder={t("placeholder")}
              language="sql"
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
            language="sql"
            value={output}
            readOnly
            className={EDITOR_CLASSES}
          />
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      rememberInput={{ remembered, setRemembered }}
      status={{
        run: last?.run ?? null,
        idle: t("idle"),
        running: progress === null ? null : { progress, onCancel: cancel },
        onSelectPosition: goTo,
      }}
    />
  );
}
