"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, type Position, problemsOf } from "@devkit/core";
import { Editor, type EditorHandle, type EditorLanguage } from "@devkit/editor";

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
import { JSON_FILES } from "@/lib/files";
import { type Run, timed } from "@/lib/timed";

import { execute, type Request, WORKER_THRESHOLD } from "./execute";
import { TypesOptions } from "./options";
import { SAMPLE } from "./sample";
import { type Settings, settingsStore, type Target } from "./settings";
import type { TypesTasks } from "./worker";

const OUTPUTS = {
  typescript: { filename: "types.ts", language: "typescript" },
  zod: { filename: "schemas.ts", language: "typescript" },
  python: { filename: "models.py", language: "python" },
  php: { filename: "types.php", language: "php" },
  java: { filename: "Root.java", language: "java" },
} as const satisfies Record<Target, { filename: string; language: EditorLanguage }>;

/** A Java file has to have the name of its public type. */
function filenameFor(target: Target, output: string): string {
  const name = /^public (?:record|(?:final )?class) ([^\s(]+)/m.exec(output)?.[1];
  return target === "java" && name ? `${name}.java` : OUTPUTS[target].filename;
}

const EDITOR_CLASSES =
  "h-72 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full";

export default function JsonToTypes() {
  const t = useTranslations("jsonToTypes");
  const editor = useRef<EditorHandle>(null);
  const { input, setInput, remembered, setRemembered } = useToolInput("json-to-types");
  const settings = useToolSettings(settingsStore);
  const [rootName, setRootName] = useState("");
  const [last, setLast] = useState<Run<string> | null>(null);
  const [pane, setPane] = useState<PaneName>("first");

  const { run, cancel, progress } = useTaskRunner<TypesTasks>(
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  // Counts runs and changes of the input: results of earlier ones are out of date.
  const version = useRef(0);
  // Whether the tool ran, or is running, on this input.
  const started = useRef(false);

  const show = (finished: Run<string>) => {
    setLast(finished);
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
  const runTool = (options: Settings, name: string, onDone?: (ok: boolean) => void) => {
    const current = ++version.current;
    started.current = true;
    cancel();
    const request: Request = { ...options, rootName: name, text: input };
    if (input.length <= WORKER_THRESHOLD) {
      const ok = show(timed(() => execute(request)));
      onDone?.(ok);
      return;
    }
    void run("execute", request).then((finished) => {
      if (current !== version.current) return;
      const ok = show(finished);
      onDone?.(ok);
    });
  };

  const start = () => {
    runTool(settings, rootName, (ok) => {
      setPane(ok ? "second" : "first");
    });
  };

  const changeSettings = (change: Partial<Settings>) => {
    settingsStore.set(change);
    // Keeps the output in line with the settings shown above it.
    if (started.current) runTool(settingsStore.get(), rootName);
  };

  const changeRootName = (name: string) => {
    setRootName(name);
    if (started.current) runTool(settings, name);
  };

  const changeInput = (text: string) => {
    version.current++;
    started.current = false;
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

  useRunShortcut(start, t("generate"));
  useCommand({ id: "json-to-types.generate", label: t("generateCommand"), run: start });

  const output = last?.result.ok ? last.result.value : "";
  const { language } = OUTPUTS[settings.target];

  return (
    <ToolLayout
      id="json-to-types"
      toolbar={
        <>
          <Button onClick={start}>{t("generate")}</Button>
          <TypesOptions
            settings={settings}
            onChange={changeSettings}
            rootName={rootName}
            onRootNameChange={changeRootName}
          />
          <SampleButton
            onLoad={() => {
              openText(SAMPLE);
            }}
          />
          <UploadButton accept={JSON_FILES} onText={openText} />
          <CopyButton text={output} />
          <DownloadButton text={output} filename={filenameFor(settings.target, output)} />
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
            language={language}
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
        run: last,
        idle: t("idle"),
        running: progress === null ? null : { progress, onCancel: cancel },
        onSelectPosition: goTo,
      }}
    />
  );
}
