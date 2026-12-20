"use client";

import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import type { Position } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import {
  analyzeHeaders,
  groupHeaders,
  type HeaderAnalysis,
  type HeaderGroup,
  parseHeaders,
} from "@devkit/tools-http";

import { ResetButton, SampleButton } from "@/components/tool/actions/buttons";
import { ToolLayout } from "@/components/tool/tool-layout";
import type { PaneName } from "@/components/workspace/split-pane";
import { useToolInput } from "@/hooks/use-tool-input";
import { type Run, timed } from "@/lib/timed";

import { CheckList } from "./check-list";
import { HeaderList } from "./header-list";
import { SAMPLE } from "./sample";
import { ScoreCard } from "./score-card";

const ID = "headers-analyzer";

interface Report {
  analysis: HeaderAnalysis;
  groups: HeaderGroup[];
}

const EDITOR_CLASSES =
  "overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50";

export default function HeadersAnalyzer() {
  const t = useTranslations("headersAnalyzer");
  const { input, setInput, ...rememberInput } = useToolInput(ID);
  const [pane, setPane] = useState<PaneName>("first");
  const editor = useRef<EditorHandle>(null);

  // Headers are short: the results follow every key.
  const run = useMemo<Run<Report> | null>(() => {
    if (input.trim() === "") return null;
    return timed(() => {
      const parsed = parseHeaders(input);
      if (!parsed.ok) return parsed;
      const value = {
        analysis: analyzeHeaders(parsed.value),
        groups: groupHeaders(parsed.value.headers),
      };
      return { ...parsed, value };
    });
  }, [input]);
  const report = run?.result.ok ? run.result.value : null;

  const goTo = (position: Position) => {
    // The editor can't take focus while its pane is hidden.
    flushSync(() => {
      setPane("first");
    });
    editor.current?.goTo(position);
  };
  const goToLine = (line: number) => {
    goTo({ line, column: 1 });
  };

  return (
    <ToolLayout
      id={ID}
      toolbar={
        <>
          <SampleButton
            onLoad={() => {
              setInput(SAMPLE);
              setPane("second");
            }}
          />
          <ResetButton
            disabled={input === ""}
            onReset={() => {
              setInput("");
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
              onChange={setInput}
              className={`${EDITOR_CLASSES} h-72 md:h-auto md:min-h-0 md:flex-1`}
            />
          </div>
        ),
      }}
      result={{
        label: t("result"),
        content: (
          <div className="flex flex-col gap-5 rounded-lg border p-4 md:h-full md:overflow-y-auto">
            {report ? (
              <>
                <ScoreCard analysis={report.analysis} />
                {(["security", "cors", "caching"] as const).map((area) => (
                  <CheckList
                    key={area}
                    area={area}
                    checks={report.analysis.checks}
                    onSelectLine={goToLine}
                  />
                ))}
                <HeaderList groups={report.groups} onSelectLine={goToLine} />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t("empty")}</p>
            )}
          </div>
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      rememberInput={rememberInput}
      status={{ run, idle: t("idle"), onSelectPosition: goTo }}
    />
  );
}
