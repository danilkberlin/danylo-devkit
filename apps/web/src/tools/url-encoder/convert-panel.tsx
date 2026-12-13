"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, problemsOf } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import { decodeUrl, encodeUrl, URL_MODES, type UrlMode } from "@devkit/tools-utils";

import { CopyButton, ResetButton, SampleButton } from "@/components/tool/actions/buttons";
import { ToolLayout } from "@/components/tool/tool-layout";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PaneName } from "@/components/workspace/split-pane";
import { useToolSettings } from "@/hooks/use-tool-settings";
import { type Run, timed } from "@/lib/timed";

import { settingsStore } from "./settings";

const SAMPLES = {
  encode: "Grüße & 100% coffee?",
  decode: "Gr%C3%BC%C3%9Fe%20%26%20100%25%20coffee%3F",
} as const;

const TEXTS = {
  encode: {
    input: "text",
    inputLabel: "textLabel",
    output: "encoded",
    outputLabel: "encodedLabel",
    placeholder: "textPlaceholder",
    idle: "encodeIdle",
  },
  decode: {
    input: "encoded",
    inputLabel: "encodedInputLabel",
    output: "text",
    outputLabel: "decodedLabel",
    placeholder: "encodedPlaceholder",
    idle: "decodeIdle",
  },
} as const;

const EDITOR_CLASSES =
  "h-72 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full";

/** Encodes or decodes while you type. */
export function ConvertPanel({ direction }: { direction: "encode" | "decode" }) {
  const t = useTranslations("urlEncoder");
  const texts = TEXTS[direction];
  const editor = useRef<EditorHandle>(null);
  const { mode } = useToolSettings(settingsStore);
  const [input, setInput] = useState("");
  const [run, setRun] = useState<Run<string> | null>(null);
  const [pane, setPane] = useState<PaneName>("first");

  const convert = (text: string, nextMode: UrlMode) => {
    const next =
      text === ""
        ? null
        : timed(() => (direction === "encode" ? encodeUrl : decodeUrl)(text, nextMode));
    setRun(next);
    editor.current?.setDiagnostics(
      (next ? problemsOf(next.result) : []).flatMap(({ line, column = 1, severity, message }) => {
        if (line === undefined) return [];
        const from = offsetAt(text, { line, column });
        return [{ from, to: from + 1, severity, message }];
      }),
    );
  };

  const changeInput = (text: string) => {
    setInput(text);
    convert(text, mode);
  };

  const output = run?.result.ok ? run.result.value : "";

  return (
    <ToolLayout
      id="url-encoder"
      toolbar={
        <>
          <Select
            value={mode}
            onValueChange={(value) => {
              const next = URL_MODES.find((option) => option === value);
              if (!next) return;
              settingsStore.set({ mode: next });
              convert(input, next);
            }}
          >
            <SelectTrigger aria-label={t("what")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {URL_MODES.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SampleButton
            onLoad={() => {
              changeInput(SAMPLES[direction]);
              setPane("second");
            }}
          />
          <CopyButton text={output} />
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
        label: t(texts.input),
        content: (
          <Editor
            ref={editor}
            aria-label={t(texts.inputLabel)}
            placeholder={t(texts.placeholder)}
            value={input}
            onChange={changeInput}
            wrap
            className={EDITOR_CLASSES}
          />
        ),
      }}
      result={{
        label: t(texts.output),
        content: (
          <Editor
            aria-label={t(texts.outputLabel)}
            value={output}
            readOnly
            wrap
            className={EDITOR_CLASSES}
          />
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      status={{
        run,
        idle: t(texts.idle),
        onSelectPosition: (position) => {
          // The editor can't take focus while its pane is hidden.
          flushSync(() => {
            setPane("first");
          });
          editor.current?.goTo(position);
        },
      }}
    />
  );
}
