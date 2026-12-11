"use client";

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
  Characters: number;
  Words: number;
  Lines: number;
}

function countText(text: string): Result<Counts> {
  return ok({
    Characters: Array.from(text).length,
    Words: text.match(/\S+/g)?.length ?? 0,
    Lines: text === "" ? 0 : text.split("\n").length,
  });
}

export default function ExampleTool() {
  const [text, setText] = useState("");
  const [run, setRun] = useState<Run<Counts> | null>(null);

  const count = () => {
    setRun(timed(() => countText(text)));
  };
  const replaceText = (next: string) => {
    setText(next);
    setRun(null);
  };
  useRunShortcut(count, "Count");

  const rows = Object.entries(run?.result.ok ? run.result.value : {}) as [string, number][];
  const output = rows.map(([label, value]) => `${label}: ${value}`).join("\n");

  return (
    <ToolLayout
      id="example"
      toolbar={
        <>
          <Button onClick={count}>Count</Button>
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
        label: "Input",
        content: (
          <FileDropZone accept={TEXT_FILES} onText={replaceText} className="h-full">
            <Textarea
              aria-label="Text to count"
              placeholder="Type, paste or drop text…"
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
        label: "Result",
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
      status={{ run, idle: "Add text, then press Count" }}
    />
  );
}
