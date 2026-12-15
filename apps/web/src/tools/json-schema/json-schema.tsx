"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, type Ref, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, type Position, problemsOf, type Result, type ToolError } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import type { Validation, ValidationProblem } from "@devkit/tools-json";
import { WORKER_ERRORS } from "@devkit/worker";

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PaneName } from "@/components/workspace/split-pane";
import { useCommand } from "@/hooks/use-command";
import { useRunShortcut } from "@/hooks/use-shortcut";
import { useTaskRunner } from "@/hooks/use-task-runner";
import { useToolInput } from "@/hooks/use-tool-input";
import { useToolSettings } from "@/hooks/use-tool-settings";
import { JSON_FILES } from "@/lib/files";
import { type Run, timed } from "@/lib/timed";

import { generate, type GenerateRequest, WORKER_THRESHOLD } from "./generate";
import { SchemaOptions } from "./options";
import { SAMPLE, SAMPLE_SCHEMA } from "./sample";
import { settingsStore } from "./settings";
import { ViolationList } from "./violation-list";
import type { SchemaTasks } from "./worker";

type Mode = "generate" | "validate";
type Source = ValidationProblem["source"];

/** A pattern in a schema can take forever for some texts. */
const VALIDATE_TIMEOUT_MS = 20_000;

const PANES = { data: "first", schema: "second" } as const satisfies Record<Source, PaneName>;

/** The text that a problem is in. Problems without a source are about the JSON. */
const sourceOf = (problem: ToolError): Source =>
  (problem as Partial<ValidationProblem>).source ?? "data";

export default function JsonSchema() {
  const t = useTranslations("jsonSchema");
  const dataEditor = useRef<EditorHandle>(null);
  const schemaEditor = useRef<EditorHandle>(null);
  const editors = { data: dataEditor, schema: schemaEditor };
  // The JSON belongs to both modes. The schema to check against is never replaced by a
  // generated one, unless the user asks for it.
  const data = useToolInput("json-schema:data");
  const schema = useToolInput("json-schema:schema");
  const texts = { data, schema };

  const settings = useToolSettings(settingsStore);
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<Mode>("generate");
  const [pane, setPane] = useState<PaneName>("first");
  const [generated, setGenerated] = useState<Run<string> | null>(null);
  const [validated, setValidated] = useState<Run<Validation> | null>(null);

  const { run, cancel, progress } = useTaskRunner<SchemaTasks>(
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  // Counts runs and changes of the input: results of earlier ones are out of date.
  const version = useRef(0);
  // Whether a schema was generated, or is being generated, from this JSON.
  const started = useRef(false);

  /** Stops what is running, so that its result isn't shown. */
  const outdate = () => {
    cancel();
    for (const { current: editor } of [dataEditor, schemaEditor]) editor?.setDiagnostics([]);
    return ++version.current;
  };

  /** Marks problems in the texts. They can have a range, or only a position. */
  const mark = (problems: (ToolError & { start?: number; end?: number })[]) => {
    for (const source of ["data", "schema"] as const) {
      editors[source].current?.setDiagnostics(
        problems.flatMap((problem) => {
          const { line, column = 1, severity, message, start, end } = problem;
          if (line === undefined || sourceOf(problem) !== source) return [];
          const from = start ?? offsetAt(texts[source].input, { line, column });
          return [{ from, to: end ?? from + 1, severity, message }];
        }),
      );
    }
  };

  const runGenerate = (change: Partial<GenerateRequest> = {}, onDone?: (ok: boolean) => void) => {
    const current = outdate();
    started.current = true;
    const request = { ...settingsStore.get(), title, text: data.input, ...change };
    const show = (finished: Run<string>) => {
      setGenerated(finished);
      mark(problemsOf(finished.result));
      onDone?.(finished.result.ok);
    };
    if (request.text.length <= WORKER_THRESHOLD) {
      show(timed(() => generate(request)));
      return;
    }
    void run("generate", request).then((finished) => {
      if (current === version.current) show(finished);
    });
  };

  const runValidate = async () => {
    const current = outdate();
    const request = { data: data.input, schema: schema.input };
    const { result, durationMs } = await run("validate", request, {
      timeoutMs: VALIDATE_TIMEOUT_MS,
    });
    if (current !== version.current) return;
    setValidated({ result: explain(result), durationMs });
    mark([...problemsOf(result), ...(result.ok ? result.value.violations : [])]);
    // On small screens, shows the text that has the problem.
    setPane(PANES[result.ok ? "data" : sourceOf(result.error)]);
  };

  /** Says in the messages which text has the problem. */
  const explain = (result: Result<Validation>): Result<Validation> => {
    const name = (problem: ToolError): ToolError => {
      if (problem.code === WORKER_ERRORS.timeout) return { ...problem, hint: t("timeoutHint") };
      if (!("source" in problem)) return problem;
      const text = sourceOf(problem) === "data" ? t("data") : t("schema");
      return { ...problem, message: t("problem", { text, message: problem.message }) };
    };
    return result.ok
      ? { ...result, warnings: result.warnings.map(name) }
      : { ok: false, error: name(result.error) };
  };

  const start = () => {
    if (mode === "validate") {
      void runValidate();
      return;
    }
    runGenerate({}, (ok) => {
      setPane(ok ? "second" : "first");
    });
  };

  const changeText = (source: Source, text: string) => {
    outdate();
    texts[source].setInput(text);
    setValidated(null);
    if (source === "data") {
      started.current = false;
      setGenerated(null);
    }
  };

  const openText = (source: Source, text: string) => {
    // The editor counts every line break as one character; positions must match it.
    changeText(source, text.replace(/\r\n?/g, "\n"));
    setPane(PANES[source]);
  };

  const changeMode = (next: Mode) => {
    // The texts and a generated schema stay. Only the marks of the other mode don't fit.
    outdate();
    setMode(next);
    setValidated(null);
    setPane("first");
  };

  const goTo = (source: Source, position: Position) => {
    // The editor can't take focus while its pane is hidden.
    flushSync(() => {
      setPane(PANES[source]);
    });
    editors[source].current?.goTo(position);
  };

  const action = mode === "generate" ? t("generate") : t("validate");
  useRunShortcut(start, action);
  useCommand({
    id: "json-schema.run",
    label: mode === "generate" ? t("generateCommand") : t("validateCommand"),
    run: start,
  });

  const output = generated?.result.ok ? generated.result.value : "";
  const last = mode === "generate" ? generated : validated;

  return (
    <Tabs
      value={mode}
      onValueChange={(value) => {
        changeMode(value as Mode);
      }}
      className="gap-3"
    >
      <TabsList aria-label={t("mode")}>
        <TabsTrigger value="generate">{t("generate")}</TabsTrigger>
        <TabsTrigger value="validate">{t("validate")}</TabsTrigger>
      </TabsList>
      {/* One panel for both modes, so that the editor of the JSON stays as it is. */}
      <TabsContent value={mode} className="flex flex-col gap-3 text-base">
        <ToolLayout
          id="json-schema"
          toolbar={
            <>
              <Button onClick={start}>{action}</Button>
              <SampleButton
                onLoad={() => {
                  if (mode === "validate") openText("schema", SAMPLE_SCHEMA);
                  openText("data", SAMPLE);
                }}
              />
              {mode === "generate" && (
                <>
                  <CopyButton text={output} />
                  <DownloadButton
                    text={output}
                    filename="schema.json"
                    mimeType="application/json"
                  />
                </>
              )}
              <ResetButton
                disabled={data.input === "" && schema.input === "" && !last}
                onReset={() => {
                  openText("schema", "");
                  openText("data", "");
                }}
              />
              {mode === "generate" && (
                <SchemaOptions
                  settings={settings}
                  onChange={(change) => {
                    settingsStore.set(change);
                    // Keeps the schema in line with the options shown above it.
                    if (started.current) runGenerate();
                  }}
                  title={title}
                  onTitleChange={(next) => {
                    setTitle(next);
                    if (started.current) runGenerate({ title: next });
                  }}
                />
              )}
            </>
          }
          input={{
            label: t("data"),
            content: (
              <TextPane
                ref={dataEditor}
                title={t("data")}
                label={t("dataLabel")}
                placeholder={t("dataPlaceholder")}
                openLabel={t("openData")}
                value={data.input}
                onChange={(text) => {
                  changeText("data", text);
                }}
                onOpen={(text) => {
                  openText("data", text);
                }}
              />
            ),
          }}
          result={{
            label: t("schema"),
            content:
              mode === "generate" ? (
                <Pane
                  key="generate"
                  title={t("schema")}
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={output === ""}
                      onClick={() => {
                        changeText("schema", output);
                        changeMode("validate");
                      }}
                    >
                      {t("use")}
                    </Button>
                  }
                >
                  <Editor
                    aria-label={t("outputLabel")}
                    language="json"
                    value={output}
                    readOnly
                    className={`${EDITOR_CLASSES} min-h-0 flex-1`}
                  />
                </Pane>
              ) : (
                <TextPane
                  key="validate"
                  ref={schemaEditor}
                  title={t("schema")}
                  label={t("schemaLabel")}
                  placeholder={t("schemaPlaceholder")}
                  openLabel={t("openSchema")}
                  value={schema.input}
                  onChange={(text) => {
                    changeText("schema", text);
                  }}
                  onOpen={(text) => {
                    openText("schema", text);
                  }}
                />
              ),
          }}
          activePane={pane}
          onActivePaneChange={setPane}
          rememberInput={{
            remembered: data.remembered && schema.remembered,
            setRemembered: (remembered) =>
              [data, schema].map((text) => text.setRemembered(remembered)).every(Boolean),
          }}
          status={{
            run: last,
            idle: mode === "generate" ? t("generateIdle") : t("validateIdle"),
            running: progress === null ? null : { progress, onCancel: cancel },
            onSelectPosition: (position, problem) => {
              goTo(sourceOf(problem), position);
            },
          }}
        />
        {mode === "validate" && (
          <ViolationList
            validation={validated?.result.ok ? validated.result.value : null}
            onSelect={({ line = 1, column = 1 }) => {
              goTo("data", { line, column });
            }}
          />
        )}
      </TabsContent>
    </Tabs>
  );
}

const EDITOR_CLASSES =
  "h-72 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full";

/** An editor below its name and a button. */
function Pane({
  title,
  action,
  children,
}: {
  title: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        {/* On small screens, the tab above has the name already. */}
        <h2 className="text-sm font-medium max-md:invisible">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  );
}

interface TextPaneProps {
  ref: Ref<EditorHandle>;
  title: string;
  /** Names the editor for screen readers. */
  label: string;
  placeholder: string;
  openLabel: string;
  value: string;
  onChange: (text: string) => void;
  /** Opens the text of a file. */
  onOpen: (text: string) => void;
}

/** A text of the user, with its own file button. */
function TextPane({
  ref,
  title,
  label,
  placeholder,
  openLabel,
  value,
  onChange,
  onOpen,
}: TextPaneProps) {
  return (
    <Pane
      title={title}
      action={<UploadButton size="sm" aria-label={openLabel} accept={JSON_FILES} onText={onOpen} />}
    >
      <FileDropZone accept={JSON_FILES} onText={onOpen} className="min-h-0 flex-1">
        <Editor
          ref={ref}
          aria-label={label}
          placeholder={placeholder}
          language="json"
          value={value}
          onChange={onChange}
          className={EDITOR_CLASSES}
        />
      </FileDropZone>
    </Pane>
  );
}
