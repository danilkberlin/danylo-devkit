"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, problemsOf, type Result, type ToolError } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import {
  explainRegex,
  explainTimeout,
  REGEX_TIMEOUT_MS,
  type RegexMatches,
  type Replaced,
  type Span,
  type Split,
} from "@devkit/tools-utils";
import { WORKER_ERRORS } from "@devkit/worker";

import { CopyButton, ResetButton, SampleButton } from "@/components/tool/actions/buttons";
import { ToolLayout } from "@/components/tool/tool-layout";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PaneName } from "@/components/workspace/split-pane";
import { useTaskRunner } from "@/hooks/use-task-runner";
import { useToolInput } from "@/hooks/use-tool-input";
import { useToolSettings } from "@/hooks/use-tool-settings";
import type { Run } from "@/lib/timed";

import { Explanation } from "./explanation";
import { markMatches } from "./marks";
import { MatchList, PartList } from "./match-list";
import { SAMPLE } from "./sample";
import { FLAGS, type Mode, MODES, settingsStore, toggleFlag } from "./settings";
import type { RegexTasks } from "./worker";

const ID = "regex-tester";

interface Request {
  pattern: string;
  flags: string;
  text: string;
  replacement: string;
  mode: Mode;
}

type Found = RegexMatches | Replaced | Split;

const isReplaced = (found: Found): found is Replaced => "output" in found;
const isSplit = (found: Found): found is Split => "parts" in found;

/** The text that a problem is about. */
type Source = "pattern" | "text" | "replacement";

const sourceOf = ({ code }: ToolError): Source => {
  if (code === "half-character") return "text";
  if (code === "unknown-group") return "replacement";
  return "pattern";
};

const EDITOR_CLASSES =
  "overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50";

export default function RegexTester() {
  const t = useTranslations("regexTester");
  const pattern = useToolInput(`${ID}:pattern`);
  const text = useToolInput(`${ID}:text`);
  const replacement = useToolInput(`${ID}:replacement`);
  const { flags, mode } = useToolSettings(settingsStore);
  const [last, setLast] = useState<{ run: Run<Found>; mode: Mode } | null>(null);
  const [pane, setPane] = useState<PaneName>("first");
  const textEditor = useRef<EditorHandle>(null);
  const patternInput = useRef<HTMLInputElement>(null);
  const replacementInput = useRef<HTMLInputElement>(null);

  const { run, cancel } = useTaskRunner<RegexTasks>(
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  // Counts the runs: results of earlier ones are out of date.
  const version = useRef(0);

  const tokens = useMemo(() => explainRegex(pattern.input, flags), [pattern.input, flags]);

  /** Shows the result of a run in the text and below it. */
  const show = (finished: Run<Found>, request: Request) => {
    const result = explain(finished.result, request);
    const editor = textEditor.current;
    editor?.setMarks(result.ok ? markMatches(result.value.matches) : []);
    editor?.setDiagnostics(
      problemsOf(result).flatMap((problem) => {
        const { line, column = 1, severity, message } = problem;
        if (line === undefined || sourceOf(problem) !== "text") return [];
        const from = offsetAt(request.text, { line, column });
        return [{ from, to: from + 1, severity, message }];
      }),
    );
    setLast({ run: { ...finished, result }, mode: request.mode });
  };

  /** Runs the pattern in the worker. Every change of the input does, so the result is live. */
  const update = (change: Partial<Request> = {}) => {
    const current = ++version.current;
    const request: Request = {
      pattern: pattern.input,
      flags,
      text: text.input,
      replacement: replacement.input,
      mode,
      ...change,
    };
    if (request.pattern === "") {
      cancel();
      textEditor.current?.setMarks([]);
      textEditor.current?.setDiagnostics([]);
      setLast(null);
      return;
    }
    const options = { timeoutMs: REGEX_TIMEOUT_MS };
    const running: Promise<Run<Found>> =
      request.mode === "replace"
        ? run("replace", request, options)
        : run(request.mode, request, options);
    void running.then((finished) => {
      if (current === version.current) show(finished, request);
    });
  };

  // Shows the result for an input that was remembered from the last visit.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      update();
    });
    return () => {
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, after the editor is there
  }, []);

  const changeFlags = (next: string) => {
    settingsStore.set({ flags: next });
    update({ flags: next });
  };

  const changeMode = (next: Mode) => {
    settingsStore.set({ mode: next });
    update({ mode: next });
  };

  const focusAt = (input: HTMLInputElement | null, column: number) => {
    // After the pane is shown: hidden fields can't have the focus.
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(column - 1, column - 1);
    });
  };

  const select = (span: Span) => {
    flushSync(() => {
      setPane("first");
    });
    textEditor.current?.reveal({ from: span.start, to: span.end });
  };

  const found = last?.run.result.ok ? last.run.result.value : null;
  const output = found && isReplaced(found) ? found.output : "";

  return (
    <Tabs
      value={mode}
      onValueChange={(next) => {
        changeMode(MODES.find((known) => known === next) ?? "match");
      }}
      className="gap-3"
    >
      <TabsList aria-label={t("mode")}>
        {MODES.map((name) => (
          <TabsTrigger key={name} value={name}>
            {t(name)}
          </TabsTrigger>
        ))}
      </TabsList>
      {/* One panel for all modes, so that the editor of the text stays as it is. */}
      <TabsContent value={mode} className="flex flex-col gap-6 text-base">
        <ToolLayout
          id={ID}
          toolbar={
            <>
              <SampleButton
                onLoad={() => {
                  pattern.setInput(SAMPLE.pattern);
                  text.setInput(SAMPLE.text);
                  replacement.setInput(SAMPLE.replacement);
                  settingsStore.set({ flags: SAMPLE.flags });
                  update({ ...SAMPLE });
                }}
              />
              <CopyButton
                text={mode === "replace" ? output : pattern.input && `/${pattern.input}/${flags}`}
                label={mode === "replace" ? t("copyOutput") : t("copyPattern")}
              />
              <ResetButton
                disabled={pattern.input === "" && text.input === "" && replacement.input === ""}
                onReset={() => {
                  pattern.setInput("");
                  text.setInput("");
                  replacement.setInput("");
                  update({ pattern: "", text: "", replacement: "" });
                  setPane("first");
                }}
              />
            </>
          }
          input={{
            label: t("input"),
            content: (
              <div className="flex h-full flex-col gap-3">
                <div className="flex flex-col gap-2">
                  <label htmlFor="regex-pattern" className="text-sm font-medium">
                    {t("pattern")}
                  </label>
                  <div className="flex items-center gap-1 font-mono">
                    <span aria-hidden="true" className="text-muted-foreground">
                      {"/"}
                    </span>
                    <Input
                      id="regex-pattern"
                      ref={patternInput}
                      value={pattern.input}
                      placeholder={t("patternPlaceholder")}
                      spellCheck={false}
                      autoComplete="off"
                      aria-invalid={last?.run.result.ok === false}
                      className="font-mono"
                      onChange={(event) => {
                        pattern.setInput(event.target.value);
                        update({ pattern: event.target.value });
                      }}
                    />
                    <span aria-hidden="true" className="text-muted-foreground">
                      {`/${flags}`}
                    </span>
                  </div>
                  <div role="group" aria-label={t("flags")} className="flex flex-wrap gap-1">
                    {FLAGS.map((flag) => {
                      const name = t(`flag.${flag}`);
                      return (
                        <button
                          key={flag}
                          type="button"
                          aria-pressed={flags.includes(flag)}
                          title={name}
                          aria-label={name}
                          className="rounded-md border px-2 py-0.5 font-mono text-sm aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                          onClick={() => {
                            changeFlags(toggleFlag(flags, flag));
                          }}
                        >
                          {flag}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {mode === "replace" && (
                  <div className="flex flex-col gap-2">
                    <label htmlFor="regex-replacement" className="text-sm font-medium">
                      {t("replacement")}
                    </label>
                    <Input
                      id="regex-replacement"
                      ref={replacementInput}
                      value={replacement.input}
                      placeholder={t("replacementPlaceholder")}
                      spellCheck={false}
                      autoComplete="off"
                      className="font-mono"
                      onChange={(event) => {
                        replacement.setInput(event.target.value);
                        update({ replacement: event.target.value });
                      }}
                    />
                  </div>
                )}
                <div className="flex min-h-0 flex-1 flex-col gap-2">
                  <h2 className="text-sm font-medium">{t("text")}</h2>
                  <Editor
                    ref={textEditor}
                    aria-label={t("textLabel")}
                    placeholder={t("textPlaceholder")}
                    value={text.input}
                    onChange={(next) => {
                      text.setInput(next);
                      update({ text: next });
                    }}
                    className={`${EDITOR_CLASSES} h-72 md:h-auto md:min-h-48 md:flex-1`}
                  />
                </div>
              </div>
            ),
          }}
          result={{
            label: t(mode === "replace" ? "output" : mode === "split" ? "parts" : "matches"),
            content: (
              <div className="flex h-full flex-col gap-3 md:overflow-y-auto">
                {!found || last?.mode !== mode ? (
                  <p className="text-sm text-muted-foreground">{t("resultEmpty")}</p>
                ) : mode === "replace" ? (
                  <>
                    <p data-testid="match-count" className="text-sm font-medium">
                      {t("replacedCount", { count: found.total })}
                    </p>
                    <Editor
                      aria-label={t("outputLabel")}
                      value={output}
                      readOnly
                      className={`${EDITOR_CLASSES} h-72 md:h-auto md:min-h-48 md:flex-1`}
                    />
                  </>
                ) : mode === "split" && isSplit(found) ? (
                  <PartList split={found} />
                ) : (
                  <MatchList text={text.input} found={found} onSelect={select} />
                )}
              </div>
            ),
          }}
          activePane={pane}
          onActivePaneChange={setPane}
          rememberInput={{
            remembered: pattern.remembered && text.remembered && replacement.remembered,
            setRemembered: (remembered) =>
              [pattern, text, replacement]
                .map((input) => input.setRemembered(remembered))
                .every(Boolean),
          }}
          status={{
            run: last?.run ?? null,
            idle: t("idle"),
            onSelectPosition: (position, problem) => {
              const source = sourceOf(problem);
              flushSync(() => {
                setPane("first");
              });
              if (source === "text") textEditor.current?.goTo(position);
              else
                focusAt(
                  source === "pattern" ? patternInput.current : replacementInput.current,
                  position.column,
                );
            },
          }}
        />
        <Explanation
          tokens={tokens}
          onSelect={({ start }) => {
            flushSync(() => {
              setPane("first");
            });
            focusAt(patternInput.current, start + 1);
          }}
        />
      </TabsContent>
    </Tabs>
  );

  /** Says why a pattern was stopped. */
  function explain(result: Result<Found>, request: Request): Result<Found> {
    if (result.ok || result.error.code !== WORKER_ERRORS.timeout) return result;
    return { ok: false, error: explainTimeout(request, REGEX_TIMEOUT_MS) };
  }
}
