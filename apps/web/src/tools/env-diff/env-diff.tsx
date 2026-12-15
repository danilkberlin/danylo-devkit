"use client";

import { ArrowLeftRightIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type Ref, useEffect, useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, problemsOf, type Result, type ToolError } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import { findHiddenParts } from "@devkit/tools-devops";

import { ResetButton, SampleButton, UploadButton } from "@/components/tool/actions/buttons";
import { FileDropZone } from "@/components/tool/actions/file-drop-zone";
import { ToolLayout } from "@/components/tool/tool-layout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { PaneName } from "@/components/workspace/split-pane";
import { useToolSettings } from "@/hooks/use-tool-settings";
import { ENV_FILES } from "@/lib/files";
import { timed } from "@/lib/timed";

import { compareFiles, type FileProblem, type Side } from "./compare-files";
import { ComparisonTable } from "./comparison-table";
import { SAMPLE } from "./sample";
import { settingsStore } from "./settings";

const PANES = { left: "first", right: "second" } as const satisfies Record<Side, PaneName>;

/** More problems than these are only counted. A file of another kind can have thousands. */
const MAX_PROBLEMS = 10;

/** As many are marked in the editors. */
const MAX_MARKED_PROBLEMS = 100;

interface EnvInput {
  text: string;
  /** The name of the file, if it was opened from one. */
  name: string | null;
  /** Whether the editor shows the values. */
  shown: boolean;
}

const EMPTY: EnvInput = { text: "", name: null, shown: false };

const sideOf = (problem: ToolError): Side => (problem as FileProblem).side;

export default function EnvDiff() {
  const t = useTranslations("envDiff");
  const id = useId();
  const leftEditor = useRef<EditorHandle>(null);
  const rightEditor = useRef<EditorHandle>(null);
  const settings = useToolSettings(settingsStore);
  const { namesOnly } = settings;
  // Not `useToolInput`: these files are full of secrets, so the tool doesn't offer to save them.
  const [inputs, setInputs] = useState<Record<Side, EnvInput>>({ left: EMPTY, right: EMPTY });
  // Counts the changes of the files.
  const [version, setVersion] = useState(0);
  const [pane, setPane] = useState<PaneName>("first");

  const left = inputs.left.text;
  const right = inputs.right.text;
  const run = useMemo(
    () =>
      left.trim() === "" || right.trim() === ""
        ? null
        : timed(() => compareFiles({ left, right }, { namesOnly })),
    [left, right, namesOnly],
  );

  useEffect(() => {
    const problems = run ? problemsOf(run.result).slice(0, MAX_MARKED_PROBLEMS) : [];
    const diagnosticsOf = (side: Side, text: string) =>
      problems.flatMap((problem) => {
        const { line, column = 1, severity, message } = problem;
        if (line === undefined || sideOf(problem) !== side) return [];
        const from = offsetAt(text, { line, column });
        return [{ from, to: from + 1, severity, message }];
      });
    leftEditor.current?.setDiagnostics(diagnosticsOf("left", left));
    rightEditor.current?.setDiagnostics(diagnosticsOf("right", right));
  }, [run, left, right]);

  // Two files with the same name, such as `.env`, could not be told apart.
  const named = inputs.left.name !== inputs.right.name;
  const files = {
    left: (named ? inputs.left.name : null) ?? t("left"),
    right: (named ? inputs.right.name : null) ?? t("right"),
  };

  const change = (next: Partial<Record<Side, EnvInput>>) => {
    setInputs((current) => ({ ...current, ...next }));
    setVersion((current) => current + 1);
  };

  const open = (side: Side, text: string, name: string) => {
    // The editor counts every line break as one character; positions must match it.
    change({ [side]: { text: text.replace(/\r\n?/g, "\n"), name, shown: false } });
    setPane(PANES[side]);
  };

  /** The outcome for the status line: says which file a problem is in, and leaves out some. */
  const summarize = <T,>(result: Result<T>): Result<T> => {
    const name = (problem: ToolError) => ({
      ...problem,
      message: t("problem", { file: files[sideOf(problem)], message: problem.message }),
    });
    if (!result.ok) return { ok: false, error: name(result.error) };
    const warnings = result.warnings.slice(0, MAX_PROBLEMS).map(name);
    const more = result.warnings.length - warnings.length;
    if (more > 0) {
      warnings.push({
        code: "more-problems",
        message: t("moreProblems", { count: more }),
        severity: "warning",
      });
    }
    return { ...result, warnings };
  };

  const paneProps = (side: Side) => ({
    side,
    input: inputs[side],
    onChange: (input: EnvInput) => {
      change({ [side]: input });
    },
    onShownChange: (shown: boolean) => {
      setInputs((current) => ({ ...current, [side]: { ...current[side], shown } }));
    },
    onOpen: (text: string, name: string) => {
      open(side, text, name);
    },
  });

  const isEmpty = left === "" && right === "";

  return (
    <div className="flex flex-col gap-4">
      <ToolLayout
        id="env-diff"
        toolbar={
          <>
            <SampleButton
              onLoad={() => {
                open("right", SAMPLE.right.text, SAMPLE.right.name);
                open("left", SAMPLE.left.text, SAMPLE.left.name);
              }}
            />
            <Button
              variant="outline"
              disabled={isEmpty}
              onClick={() => {
                change({ left: inputs.right, right: inputs.left });
              }}
            >
              <ArrowLeftRightIcon data-icon="inline-start" aria-hidden="true" />
              {t("swap")}
            </Button>
            <ResetButton
              disabled={isEmpty}
              onReset={() => {
                change({ left: EMPTY, right: EMPTY });
                setPane("first");
              }}
            />
            {(["namesOnly", "onlyDifferences"] as const).map((setting) => (
              <div key={setting} className="flex items-center gap-2">
                <Switch
                  id={`${id}-${setting}`}
                  checked={settings[setting]}
                  onCheckedChange={(checked) => {
                    settingsStore.set({ [setting]: checked });
                  }}
                />
                <Label htmlFor={`${id}-${setting}`}>{t(setting)}</Label>
              </div>
            ))}
          </>
        }
        input={{ label: t("left"), content: <FilePane ref={leftEditor} {...paneProps("left")} /> }}
        result={{
          label: t("right"),
          content: <FilePane ref={rightEditor} {...paneProps("right")} />,
        }}
        activePane={pane}
        onActivePaneChange={setPane}
        status={{
          run: run && { ...run, result: summarize(run.result) },
          idle: t("idle"),
          onSelectPosition: (position, problem) => {
            const side = sideOf(problem);
            // The editor can't take focus while its pane is hidden.
            flushSync(() => {
              setPane(PANES[side]);
            });
            (side === "left" ? leftEditor : rightEditor).current?.goTo(position);
          },
        }}
      />
      {run?.result.ok && (
        <ComparisonTable
          key={version}
          comparison={run.result.value}
          files={files}
          namesOnly={namesOnly}
          onlyDifferences={settings.onlyDifferences}
        />
      )}
    </div>
  );
}

interface FilePaneProps {
  side: Side;
  ref: Ref<EditorHandle>;
  input: EnvInput;
  onChange: (input: EnvInput) => void;
  onShownChange: (shown: boolean) => void;
  onOpen: (text: string, name: string) => void;
}

/** One of the two files. Its values are dots until the user shows them. */
function FilePane({ side, ref, input, onChange, onShownChange, onOpen }: FilePaneProps) {
  const t = useTranslations("envDiff");
  const { text, name, shown } = input;
  const Icon = shown ? EyeOffIcon : EyeIcon;
  const label = t(`${side}Label`);
  const openFile = t(`${side}OpenFile`);
  const toggle = shown ? t("hideValues") : t("showValues");
  const toggleLabel = shown ? t(`${side}Hide`) : t(`${side}Show`);

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-sm font-medium">{name ?? t(side)}</h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={toggleLabel}
          onClick={() => {
            onShownChange(!shown);
          }}
        >
          <Icon data-icon="inline-start" aria-hidden="true" />
          {toggle}
        </Button>
        <UploadButton size="sm" aria-label={openFile} accept={ENV_FILES} onText={onOpen} />
      </div>
      <FileDropZone accept={ENV_FILES} onText={onOpen} className="min-h-0 flex-1">
        <Editor
          ref={ref}
          aria-label={label}
          placeholder={t("placeholder")}
          language="dotenv"
          value={text}
          hide={shown ? undefined : findHiddenParts}
          onChange={(next) => {
            // Another text after an empty one is another file.
            onChange({ text: next, name: next === "" ? null : name, shown });
          }}
          className="h-72 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full"
        />
      </FileDropZone>
    </div>
  );
}
