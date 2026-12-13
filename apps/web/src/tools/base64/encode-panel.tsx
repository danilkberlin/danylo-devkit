"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { ok } from "@devkit/core";
import { Editor } from "@devkit/editor";
import { detectFileType, encodeBase64, toDataUrl } from "@devkit/tools-utils";

import {
  CopyButton,
  DownloadButton,
  OpenFileButton,
  ResetButton,
  SampleButton,
} from "@/components/tool/actions/buttons";
import { DropZone } from "@/components/tool/actions/file-drop-zone";
import { FileCard } from "@/components/tool/file-card";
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
import { cn } from "@/lib/utils";

import { MAX_WRAPPED_LENGTH, settingsStore, type Style, STYLES } from "./settings";

const SAMPLE = "Grüße, привіт, 你好 👋";

/** Larger files would make an output that no editor or browser handles well. */
export const MAX_ENCODE_BYTES = 10 * 1024 * 1024;

const EDITOR_CLASSES =
  "h-72 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full";

interface Source {
  bytes: Uint8Array;
  mimeType: string;
}

function encode({ bytes, mimeType }: Source, style: Style): Run<string> {
  return timed(() =>
    ok(style === "dataUrl" ? toDataUrl(bytes, mimeType) : encodeBase64(bytes, style)),
  );
}

/** Text or a file on the left, its Base64 on the right. */
export function EncodePanel() {
  const t = useTranslations("base64");
  const tFiles = useTranslations("files");
  const { style } = useToolSettings(settingsStore);
  const [text, setText] = useState("");
  // When a file is open, it is encoded instead of the text.
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [run, setRun] = useState<Run<string> | null>(null);
  const [pane, setPane] = useState<PaneName>("first");
  // Counts changes: a file that was read too late must not replace a newer input.
  const version = useRef(0);

  const changeSource = (next: Source | null) => {
    version.current++;
    setSource(next);
    setRun(next && encode(next, style));
  };

  const changeText = (next: string) => {
    setText(next);
    setFile(null);
    changeSource(
      next === ""
        ? null
        : { bytes: new TextEncoder().encode(next), mimeType: "text/plain;charset=utf-8" },
    );
  };

  const openFile = async (next: File) => {
    if (next.size > MAX_ENCODE_BYTES) {
      toast.error(tFiles("size", { filename: next.name }), {
        description: tFiles("sizeHint", { megabytes: MAX_ENCODE_BYTES / 1024 / 1024 }),
      });
      return;
    }
    const current = ++version.current;
    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await next.arrayBuffer());
    } catch {
      toast.error(tFiles("unreadable", { filename: next.name }));
      return;
    }
    if (current !== version.current) return;
    setFile(next);
    changeSource({
      bytes,
      mimeType: next.type || (detectFileType(bytes)?.mimeType ?? "application/octet-stream"),
    });
    setPane("second");
  };

  const output = run?.result.ok ? run.result.value : "";

  return (
    <ToolLayout
      id="base64"
      toolbar={
        <>
          <Select
            value={style}
            onValueChange={(value) => {
              const next = STYLES.find((option) => option === value);
              if (!next) return;
              settingsStore.set({ style: next });
              if (source) setRun(encode(source, next));
            }}
          >
            <SelectTrigger aria-label={t("style")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STYLES.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SampleButton
            onLoad={() => {
              changeText(SAMPLE);
              setPane("second");
            }}
          />
          <OpenFileButton label={t("openFile")} onFile={(next) => void openFile(next)} />
          <CopyButton text={output} />
          <DownloadButton text={output} filename="encoded.txt" />
          <ResetButton
            disabled={!source}
            onReset={() => {
              changeText("");
              setPane("first");
            }}
          />
        </>
      }
      input={{
        label: t("content"),
        content: (
          <DropZone onFile={(next) => void openFile(next)} className="h-full">
            {file ? (
              <FileCard
                file={file}
                onClose={() => {
                  changeText(text);
                }}
              />
            ) : (
              <Editor
                aria-label={t("contentLabel")}
                placeholder={t("contentPlaceholder")}
                value={text}
                onChange={changeText}
                wrap
                className={EDITOR_CLASSES}
              />
            )}
          </DropZone>
        ),
      }}
      result={{
        label: t("base64"),
        content: (
          <Editor
            aria-label={t("base64Label")}
            value={output}
            readOnly
            wrap={output.length <= MAX_WRAPPED_LENGTH}
            className={cn(EDITOR_CLASSES, "h-96")}
          />
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      status={{ run, idle: t("encodeIdle") }}
    />
  );
}
