"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, problemsOf } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import { decodeBase64, type DecodedBase64, decodeUtf8, detectFileType } from "@devkit/tools-utils";

import {
  CopyButton,
  DownloadButton,
  ResetButton,
  SampleButton,
  UploadButton,
} from "@/components/tool/actions/buttons";
import { FileDropZone } from "@/components/tool/actions/file-drop-zone";
import { ToolLayout } from "@/components/tool/tool-layout";
import type { PaneName } from "@/components/workspace/split-pane";
import { TEXT_FILES } from "@/lib/files";
import { type Run, timed } from "@/lib/timed";

import { DecodedView } from "./decoded-view";
import { MAX_WRAPPED_LENGTH } from "./settings";

/** A small SVG image, so that the sample shows the preview too. */
const SAMPLE =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0MCA0MCIgd2lkdGg9IjE2MCI+CiAgPGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMTgiIGZpbGw9IiNmNTllMGIiLz4KICA8cGF0aCBkPSJNMTIgMjFsNiA2IDEwLTEyIiBmaWxsPSJub25lIiBzdHJva2U9IiNmZmYiIHN0cm9rZS13aWR0aD0iNCIvPgo8L3N2Zz4K";

/** What the bytes are: a text, an image to preview, or a file to download. */
function describe({ bytes, mimeType: declared }: DecodedBase64) {
  const detected = detectFileType(bytes);
  const text = decodeUtf8(bytes);
  const mimeType = detected?.mimeType ?? declared;
  return {
    bytes,
    text,
    mimeType,
    isImage: mimeType?.startsWith("image/") ?? false,
    filename: `decoded.${detected?.extension ?? (text === null ? "bin" : "txt")}`,
  };
}

/** Base64 on the left, what it contains on the right. */
export function DecodePanel() {
  const t = useTranslations("base64");
  const editor = useRef<EditorHandle>(null);
  const [input, setInput] = useState("");
  const [run, setRun] = useState<Run<DecodedBase64> | null>(null);
  const [pane, setPane] = useState<PaneName>("first");
  const decoded = run?.result.ok ? describe(run.result.value) : null;

  const changeInput = (text: string) => {
    setInput(text);
    const next = text.trim() === "" ? null : timed(() => decodeBase64(text));
    setRun(next);
    editor.current?.setDiagnostics(
      (next ? problemsOf(next.result) : []).flatMap(({ line, column = 1, severity, message }) => {
        if (line === undefined) return [];
        const from = offsetAt(text, { line, column });
        return [{ from, to: from + 1, severity, message }];
      }),
    );
    return next?.result.ok ?? false;
  };

  const openText = (text: string) => {
    // The editor counts every line break as one character; positions must match it.
    const worked = changeInput(text.replace(/\r\n?/g, "\n"));
    setPane(worked ? "second" : "first");
  };

  return (
    <ToolLayout
      id="base64"
      toolbar={
        <>
          <SampleButton
            onLoad={() => {
              openText(SAMPLE);
            }}
          />
          <UploadButton accept={TEXT_FILES} onText={openText} />
          <CopyButton text={decoded?.text ?? ""} />
          <DownloadButton
            text={decoded?.bytes ?? ""}
            filename={decoded?.filename ?? ""}
            mimeType={decoded?.mimeType ?? "application/octet-stream"}
          />
          <ResetButton
            disabled={input === ""}
            onReset={() => {
              openText("");
            }}
          />
        </>
      }
      input={{
        label: t("base64"),
        content: (
          <FileDropZone accept={TEXT_FILES} onText={openText} className="h-full">
            <Editor
              ref={editor}
              aria-label={t("inputLabel")}
              placeholder={t("inputPlaceholder")}
              value={input}
              onChange={changeInput}
              wrap={input.length <= MAX_WRAPPED_LENGTH}
              className="h-72 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full"
            />
          </FileDropZone>
        ),
      }}
      result={{
        label: t("result"),
        content: <DecodedView decoded={decoded} />,
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      status={{
        run,
        idle: t("decodeIdle"),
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
