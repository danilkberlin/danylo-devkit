"use client";

import { ArrowLeftRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type Ref, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, type Position, problemsOf, type Result, type ToolError } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import type { DiffProblem, JsonDiff as Diff } from "@devkit/tools-json";

import { ResetButton, SampleButton, UploadButton } from "@/components/tool/actions/buttons";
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

import { ChangeList } from "./change-list";
import { execute, type Request, WORKER_THRESHOLD } from "./execute";
import { changedPart, markChanges, type Side } from "./marks";
import { DiffOptionsForm, type TypedOptions } from "./options";
import { SAMPLE } from "./sample";
import { type Settings, settingsStore, splitPaths } from "./settings";
import type { DiffTasks } from "./worker";

const SIDES: readonly Side[] = ["left", "right"];
const PANES = { left: "first", right: "second" } as const satisfies Record<Side, PaneName>;

/** The document that a problem is in, if it is in one of them. */
const sideOf = (problem: ToolError): Side | undefined =>
  SIDES.find((side) => side === (problem as Partial<DiffProblem>).source);

export default function JsonDiff() {
  const t = useTranslations("jsonDiff");
  const leftEditor = useRef<EditorHandle>(null);
  const rightEditor = useRef<EditorHandle>(null);
  const left = useToolInput("json-diff:left");
  const right = useToolInput("json-diff:right");
  const inputs = { left, right };
  const editors = { left: leftEditor, right: rightEditor };

  const settings = useToolSettings(settingsStore);
  const [typed, setTyped] = useState<TypedOptions>({ key: "id", ignore: "" });
  const [last, setLast] = useState<Run<Diff> | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [pane, setPane] = useState<PaneName>("first");

  const { run, cancel, progress } = useTaskRunner<DiffTasks>(
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  // Counts runs and changes of the input: results of earlier ones are out of date.
  const version = useRef(0);
  // The typed options of the last run on these documents.
  const compared = useRef<TypedOptions | null>(null);

  const show = ({ result, durationMs }: Run<Diff>) => {
    const problems = problemsOf(result);
    const changes = result.ok ? result.value.changes : [];
    for (const side of SIDES) {
      const editor = editors[side].current;
      const text = inputs[side].input;
      editor?.setDiagnostics(
        problems.flatMap((problem) => {
          const { line, column = 1, severity, message } = problem;
          if (line === undefined || sideOf(problem) !== side) return [];
          const from = offsetAt(text, { line, column });
          return [{ from, to: from + 1, severity, message }];
        }),
      );
      editor?.setMarks(markChanges(changes, side));
      editor?.reveal(null);
    }
    setSelected(null);
    setLast({ result: nameSides(result), durationMs });
  };

  /** Says in the messages which document has the problem. */
  const nameSides = (result: Result<Diff>): Result<Diff> => {
    const name = (problem: ToolError) => {
      const side = sideOf(problem);
      if (!side) return problem;
      return {
        ...problem,
        message: t("problem", { document: t(side), message: problem.message }),
      };
    };
    return result.ok
      ? { ...result, warnings: result.warnings.map(name) }
      : { ok: false, error: name(result.error) };
  };

  const compare = (options: Settings = settings) => {
    const current = ++version.current;
    compared.current = typed;
    cancel();
    const request: Request = {
      left: left.input,
      right: right.input,
      arrays: options.arrays,
      ignoreOrder: options.ignoreOrder,
      key: typed.key.trim(),
      ignore: splitPaths(typed.ignore),
    };
    if (request.left.length + request.right.length <= WORKER_THRESHOLD) {
      show(timed(() => execute(request)));
      return;
    }
    void run("execute", request).then((finished) => {
      if (current === version.current) show(finished);
    });
  };

  const changeInput = (side: Side, text: string) => {
    version.current++;
    compared.current = null;
    cancel();
    inputs[side].setInput(text);
    setLast(null);
    setSelected(null);
    for (const { current: editor } of [leftEditor, rightEditor]) {
      editor?.setDiagnostics([]);
      editor?.setMarks([]);
      editor?.reveal(null);
    }
  };

  // The editor counts every line break as one character; positions must match it.
  const openText = (side: Side, text: string) => {
    changeInput(side, text.replace(/\r\n?/g, "\n"));
    setPane(PANES[side]);
  };

  const openBoth = (texts: Record<Side, string>) => {
    openText("right", texts.right);
    openText("left", texts.left);
  };

  /** Scrolls both editors to a change. */
  const reveal = (index: number) => {
    const change = last?.result.ok ? last.result.value.changes[index] : undefined;
    if (!change) return;
    for (const side of SIDES) editors[side].current?.reveal(changedPart(change, side));
  };

  const select = (index: number) => {
    const change = last?.result.ok ? last.result.value.changes[index] : undefined;
    // On small screens only one editor is visible, and only that one can scroll.
    flushSync(() => {
      setSelected(index);
      setPane(change?.right ? "second" : "first");
    });
    reveal(index);
  };

  const changePane = (next: PaneName) => {
    flushSync(() => {
      setPane(next);
    });
    if (selected !== null) reveal(selected);
  };

  const goTo = (position: Position, problem: ToolError) => {
    const side = sideOf(problem) ?? "left";
    // The editor can't take focus while its pane is hidden.
    flushSync(() => {
      setPane(PANES[side]);
    });
    editors[side].current?.goTo(position);
  };

  useRunShortcut(() => {
    compare();
  }, t("compare"));

  useCommand({
    id: "json-diff.compare",
    label: t("compareCommand"),
    run: () => {
      compare();
    },
  });

  return (
    <div className="flex flex-col gap-3">
      <ToolLayout
        id="json-diff"
        toolbar={
          <>
            <Button
              onClick={() => {
                compare();
              }}
            >
              {t("compare")}
            </Button>
            <SampleButton
              onLoad={() => {
                openBoth(SAMPLE);
              }}
            />
            <Button
              variant="outline"
              disabled={left.input === "" && right.input === ""}
              onClick={() => {
                openBoth({ left: right.input, right: left.input });
              }}
            >
              <ArrowLeftRightIcon data-icon="inline-start" aria-hidden="true" />
              {t("swap")}
            </Button>
            <ResetButton
              disabled={left.input === "" && right.input === "" && !last}
              onReset={() => {
                openBoth({ left: "", right: "" });
              }}
            />
            <DiffOptionsForm
              settings={settings}
              onSettingsChange={(change) => {
                settingsStore.set(change);
                // Keeps the changes in line with the options shown above them.
                if (compared.current) compare(settingsStore.get());
              }}
              typed={typed}
              onTypedChange={(change) => {
                setTyped({ ...typed, ...change });
              }}
              onTypedDone={() => {
                if (compared.current && compared.current !== typed) compare();
              }}
            />
          </>
        }
        input={{
          label: t("left"),
          content: (
            <DocumentPane
              side="left"
              ref={leftEditor}
              value={left.input}
              onChange={changeInput}
              onOpen={openText}
            />
          ),
        }}
        result={{
          label: t("right"),
          content: (
            <DocumentPane
              side="right"
              ref={rightEditor}
              value={right.input}
              onChange={changeInput}
              onOpen={openText}
            />
          ),
        }}
        activePane={pane}
        onActivePaneChange={changePane}
        rememberInput={{
          remembered: left.remembered && right.remembered,
          setRemembered: (remembered) => {
            const saved = SIDES.map((side) => inputs[side].setRemembered(remembered));
            return saved.every(Boolean);
          },
        }}
        status={{
          run: last,
          idle: t("idle"),
          running: progress === null ? null : { progress, onCancel: cancel },
          onSelectPosition: goTo,
        }}
      />
      {last?.result.ok && (
        <ChangeList
          diff={last.result.value}
          left={left.input}
          right={right.input}
          selected={selected}
          onSelect={select}
        />
      )}
    </div>
  );
}

interface DocumentPaneProps {
  side: Side;
  ref: Ref<EditorHandle>;
  value: string;
  onChange: (side: Side, text: string) => void;
  /** Opens the text of a file. */
  onOpen: (side: Side, text: string) => void;
}

/** One of the two documents, with its own file button. */
function DocumentPane({ side, ref, value, onChange, onOpen }: DocumentPaneProps) {
  const t = useTranslations("jsonDiff");
  const label = t(`${side}Label`);
  const openFile = t(`${side}OpenFile`);
  const open = (text: string) => {
    onOpen(side, text);
  };

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        {/* On small screens, the tab above has the name already. */}
        <h2 className="text-sm font-medium max-md:invisible">{t(side)}</h2>
        <UploadButton size="sm" aria-label={openFile} accept={JSON_FILES} onText={open} />
      </div>
      <FileDropZone accept={JSON_FILES} onText={open} className="min-h-0 flex-1">
        <Editor
          ref={ref}
          aria-label={label}
          placeholder={t("placeholder")}
          language="json"
          value={value}
          onChange={(text) => {
            onChange(side, text);
          }}
          className="h-72 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full"
        />
      </FileDropZone>
    </div>
  );
}
