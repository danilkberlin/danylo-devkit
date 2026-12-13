"use client";

import { FileIcon, XIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Editor } from "@devkit/editor";
import {
  formatHash,
  type Hash,
  HASH_FORMATS,
  type HashOptions,
  hashText,
  type HmacKey,
} from "@devkit/tools-security";

import {
  CopyButton,
  OpenFileButton,
  ResetButton,
  SampleButton,
} from "@/components/tool/actions/buttons";
import { DropZone } from "@/components/tool/actions/file-drop-zone";
import { ToolLayout } from "@/components/tool/tool-layout";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PaneName } from "@/components/workspace/split-pane";
import { useCommand } from "@/hooks/use-command";
import { useRunShortcut } from "@/hooks/use-shortcut";
import { useTaskRunner } from "@/hooks/use-task-runner";
import { useToolSettings } from "@/hooks/use-tool-settings";
import { type Run, timed } from "@/lib/timed";

import { HashOptionsForm } from "./options";
import { HashResults } from "./results";
import { settingsStore } from "./settings";
import type { HashTasks } from "./worker";

const SAMPLE = "The quick brown fox jumps over the lazy dog";

/** Longer texts are hashed in a worker, like files, so that the page doesn't freeze. */
const WORKER_THRESHOLD = 1_000_000;

const NO_KEY: HmacKey = { text: "", encoding: "text" };

const FORMAT_LABELS = { hex: "hex", hexUpper: "hexUpper", base64: "base64" } as const;

export default function HashGenerator() {
  const t = useTranslations("hashGenerator");
  const settings = useToolSettings(settingsStore);
  const { algorithms, format } = settings;
  const [text, setText] = useState("");
  // When a file is open, it is hashed instead of the text.
  const [file, setFile] = useState<File | null>(null);
  const [hmac, setHmac] = useState(false);
  const [key, setKey] = useState(NO_KEY);
  const [expected, setExpected] = useState("");
  const [last, setLast] = useState<Run<Hash[]> | null>(null);
  const [pane, setPane] = useState<PaneName>("first");
  // Counts runs and changes: results of earlier ones are out of date.
  const version = useRef(0);

  const { run, cancel, progress } = useTaskRunner<HashTasks>(
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );

  const calculate = async (source: string | File) => {
    const current = ++version.current;
    cancel();
    const options: HashOptions = {
      algorithms: settingsStore.get().algorithms,
      key: hmac ? key : undefined,
    };
    const finished =
      typeof source === "string" && source.length <= WORKER_THRESHOLD
        ? timed(() => hashText(source, options))
        : await run("hash", { blob: new Blob([source]), options });
    if (current !== version.current) return;
    setLast(finished);
    setPane(finished.result.ok ? "second" : "first");
  };
  const start = () => {
    void calculate(file ?? text);
  };

  /** Hashes of another input or key must not stay next to the new one. */
  const clear = () => {
    version.current++;
    cancel();
    setLast(null);
  };

  const openFile = (next: File) => {
    setFile(next);
    void calculate(next);
  };

  useRunShortcut(start, t("calculate"));
  useCommand({ id: "hash-generator.calculate", label: t("calculateCommand"), run: start });

  const hashes = last?.result.ok ? last.result.value : null;

  return (
    <ToolLayout
      id="hash-generator"
      toolbar={
        <>
          <Button onClick={start}>{t("calculate")}</Button>
          <Select
            value={format}
            onValueChange={(value) => {
              settingsStore.set({ format: HASH_FORMATS.find((option) => option === value) });
            }}
          >
            <SelectTrigger aria-label={t("format")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HASH_FORMATS.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(FORMAT_LABELS[option])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SampleButton
            onLoad={() => {
              clear();
              setFile(null);
              setText(SAMPLE);
              setPane("first");
            }}
          />
          <OpenFileButton label={t("openFile")} onFile={openFile} />
          <CopyButton
            label={t("copyAll")}
            text={(hashes ?? [])
              .map(({ algorithm, bytes }) => `${algorithm}: ${formatHash(bytes, format)}`)
              .join("\n")}
          />
          <ResetButton
            disabled={text === "" && !file && !last && key.text === "" && expected === ""}
            onReset={() => {
              clear();
              setText("");
              setFile(null);
              setKey(NO_KEY);
              setExpected("");
              setPane("first");
            }}
          />
        </>
      }
      input={{
        label: t("input"),
        content: (
          <DropZone onFile={openFile} className="h-full">
            <div className="flex flex-col gap-4 rounded-lg border p-4 md:h-full md:overflow-y-auto">
              {file ? (
                <FileCard
                  file={file}
                  onClose={() => {
                    clear();
                    setFile(null);
                  }}
                />
              ) : (
                <Editor
                  aria-label={t("inputLabel")}
                  placeholder={t("placeholder")}
                  value={text}
                  onChange={(next) => {
                    setText(next);
                    clear();
                  }}
                  wrap
                  className="h-40 shrink-0 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-48"
                />
              )}
              <HashOptionsForm
                algorithms={algorithms}
                onAlgorithmsChange={(next) => {
                  settingsStore.set({ algorithms: next });
                  clear();
                }}
                hmac={hmac}
                onHmacChange={(next) => {
                  setHmac(next);
                  clear();
                }}
                hmacKey={key}
                onHmacKeyChange={(next) => {
                  setKey(next);
                  clear();
                }}
              />
            </div>
          </DropZone>
        ),
      }}
      result={{
        label: t("hashes"),
        content: (
          <HashResults
            hashes={hashes}
            hmac={hmac}
            format={format}
            expected={expected}
            onExpectedChange={setExpected}
          />
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      status={{
        run: last,
        idle: t("idle"),
        running: progress === null ? null : { progress, onCancel: cancel },
      }}
    />
  );
}

function FileCard({ file, onClose }: { file: File; onClose: () => void }) {
  const t = useTranslations("hashGenerator");
  const format = useFormatter();
  const megabytes = file.size / 1024 / 1024;
  const size =
    megabytes < 0.1
      ? t("bytes", { count: file.size })
      : t("megabytes", { size: format.number(megabytes, { maximumFractionDigits: 1 }) });

  return (
    <div className="flex items-center gap-3 rounded-lg border px-3 py-2">
      <FileIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere">{file.name}</p>
        <p className="text-sm text-muted-foreground">{size}</p>
      </div>
      <Button variant="ghost" size="icon" aria-label={t("closeFile")} onClick={onClose}>
        <XIcon aria-hidden="true" />
      </Button>
    </div>
  );
}
