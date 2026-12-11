"use client";

import { useMemo, useState } from "react";

import { ok, type Result } from "@devkit/core";

import { ToolLayout } from "@/components/tool/tool-layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { timed } from "@/lib/timed";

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
  const run = useMemo(() => timed(() => countText(text)), [text]);

  return (
    <ToolLayout
      id="example"
      toolbar={
        <>
          <Button
            variant="outline"
            onClick={() => {
              setText("Hello DevKit\nSecond line");
            }}
          >
            Load sample
          </Button>
          <Button
            variant="ghost"
            disabled={text === ""}
            onClick={() => {
              setText("");
            }}
          >
            Reset
          </Button>
        </>
      }
      input={{
        label: "Input",
        content: (
          <Textarea
            aria-label="Text to count"
            placeholder="Type or paste text…"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
            className="h-full min-h-80 resize-none font-mono md:min-h-0"
          />
        ),
      }}
      result={{
        label: "Result",
        content: (
          <dl className="grid h-full content-start gap-3 rounded-lg border p-4">
            {Object.entries(run.result.ok ? run.result.value : {}).map(([label, count]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-mono">{count}</dd>
              </div>
            ))}
          </dl>
        ),
      }}
      status={{ run: text === "" ? null : run, idle: "Waiting for input" }}
    />
  );
}
