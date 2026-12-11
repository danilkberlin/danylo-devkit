"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { ok, type Result } from "@devkit/core";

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
import { Textarea } from "@/components/ui/textarea";
import { useRunShortcut } from "@/hooks/use-shortcut";
import { TEXT_FILES } from "@/lib/files";
import { type Run, timed } from "@/lib/timed";

interface Counts {
  characters: number;
  words: number;
  lines: number;
}

function countText(text: string): Result<Counts> {
  return ok({
    characters: Array.from(text).length,
    words: text.match(/\S+/g)?.length ?? 0,
    lines: text === "" ? 0 : text.split("\n").length,
  });
}

export default function ExampleTool() {
  const t = useTranslations("exampleTool");
  const [text, setText] = useState("");
  const [run, setRun] = useState<Run<Counts> | null>(null);

  const count = () => {
    setRun(timed(() => countText(text)));
  };
  const replaceText = (next: string) => {
    setText(next);
    setRun(null);
  };
  useRunShortcut(count, t("count"));

  const counts = run?.result.ok ? run.result.value : null;
  const rows = counts
    ? (["characters", "words", "lines"] as const).map((key) => [t(key), counts[key]] as const)
    : [];
  const output = rows.map(([label, value]) => `${label}: ${value}`).join("\n");

  return (
    <ToolLayout
      id="example"
      toolbar={
        <>
          <Button onClick={count}>{t("count")}</Button>
          <SampleButton
            onLoad={() => {
              replaceText("Hello DevKit\nSecond line");
            }}
          />
          <UploadButton accept={TEXT_FILES} onText={replaceText} />
          <CopyButton text={output} />
          <DownloadButton text={output} filename="counts.txt" />
          <ResetButton
            disabled={text === ""}
            onReset={() => {
              replaceText("");
            }}
          />
        </>
      }
      input={{
        label: t("input"),
        content: (
          <FileDropZone accept={TEXT_FILES} onText={replaceText} className="h-full">
            <Textarea
              aria-label={t("inputLabel")}
              placeholder={t("placeholder")}
              value={text}
              onChange={(event) => {
                replaceText(event.target.value);
              }}
              className="h-full min-h-80 resize-none font-mono md:min-h-0"
            />
          </FileDropZone>
        ),
      }}
      result={{
        label: t("result"),
        content: (
          <dl className="grid h-full min-h-80 content-start gap-3 rounded-lg border p-4 md:min-h-0">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-mono">{value}</dd>
              </div>
            ))}
          </dl>
        ),
      }}
      status={{ run, idle: t("idle") }}
    />
  );
}
