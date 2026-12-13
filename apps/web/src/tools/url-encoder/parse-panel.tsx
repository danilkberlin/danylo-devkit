"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, problemsOf } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import { parseUrl, type QueryParam, replaceQuery, type UrlInfo } from "@devkit/tools-utils";

import { CopyButton, ResetButton, SampleButton } from "@/components/tool/actions/buttons";
import { ToolLayout } from "@/components/tool/tool-layout";
import type { PaneName } from "@/components/workspace/split-pane";
import { type Run, timed } from "@/lib/timed";

import { QueryTable, type Row } from "./query-table";

const SAMPLE =
  "https://shop.example.com:8443/search/caf%C3%A9?q=flat+white&size=250%20ml&sort=#reviews";

/** A URL on the left, its parts and its query parameters on the right. Both can be edited. */
export function ParsePanel() {
  const t = useTranslations("urlEncoder");
  const editor = useRef<EditorHandle>(null);
  const [url, setUrl] = useState("");
  const [run, setRun] = useState<Run<UrlInfo> | null>(null);
  // Not only in the URL: a new, still empty row isn't a part of it.
  const [rows, setRows] = useState<Row[]>([]);
  const [pane, setPane] = useState<PaneName>("first");
  const nextId = useRef(0);

  const toRow = (param: QueryParam): Row => ({ ...param, id: nextId.current++ });

  /** Parses the URL. Returns its parameters, or `null` if it isn't valid. */
  const read = (text: string): QueryParam[] | null => {
    const next = text.trim() === "" ? null : timed(() => parseUrl(text));
    setUrl(text);
    setRun(next);
    editor.current?.setDiagnostics(
      (next ? problemsOf(next.result) : []).flatMap(({ line, column = 1, severity, message }) => {
        if (line === undefined) return [];
        const from = offsetAt(text, { line, column });
        return [{ from, to: from + 1, severity, message }];
      }),
    );
    return next?.result.ok ? next.result.value.params : null;
  };

  const changeUrl = (text: string) => {
    setRows((read(text) ?? []).map(toRow));
  };

  const changeRows = (next: Row[]) => {
    setRows(next);
    read(replaceQuery(url, next));
  };

  const info = run?.result.ok ? run.result.value : null;

  return (
    <ToolLayout
      id="url-encoder"
      toolbar={
        <>
          <SampleButton
            onLoad={() => {
              changeUrl(SAMPLE);
              setPane("second");
            }}
          />
          <CopyButton text={url.trim()} label={t("copyUrl")} />
          <ResetButton
            disabled={url === "" && rows.length === 0}
            onReset={() => {
              changeUrl("");
              setPane("first");
            }}
          />
        </>
      }
      input={{
        label: t("url"),
        content: (
          <Editor
            ref={editor}
            aria-label={t("urlLabel")}
            placeholder={t("urlPlaceholder")}
            value={url}
            onChange={changeUrl}
            wrap
            className="h-40 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full"
          />
        ),
      }}
      result={{
        label: t("parts"),
        content: (
          <div className="flex flex-col gap-6 rounded-lg border p-4 md:h-full md:overflow-y-auto">
            {info ? (
              <>
                <Parts info={info} />
                <QueryTable
                  rows={rows}
                  onChange={changeRows}
                  onAdd={() => {
                    setRows([...rows, toRow({ name: "", value: "" })]);
                  }}
                />
              </>
            ) : (
              <p className="text-muted-foreground">{t("parseEmpty")}</p>
            )}
          </div>
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      status={{
        run,
        idle: t("parseIdle"),
        onSelectPosition: (position) => {
          // The editor can't take focus while its pane is hidden.
          flushSync(() => {
            setPane("first");
          });
          editor.current?.goTo(position);
        },
      }}
    />
  );
}

function Parts({ info }: { info: UrlInfo }) {
  const t = useTranslations("urlEncoder");
  const { scheme, username, password, host, port, path, fragment } = info;
  const parts = [
    { name: t("scheme"), value: scheme },
    { name: t("username"), value: username },
    { name: t("password"), value: password },
    { name: t("host"), value: host },
    {
      name: t("port"),
      value: port && (port.isDefault ? t("defaultPort", { port: port.number }) : port.number),
    },
    { name: t("path"), value: path },
    { name: t("fragment"), value: fragment },
  ];

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
      {parts.map(
        ({ name, value }) =>
          value && (
            <div key={name} className="contents">
              <dt className="text-sm leading-6 text-muted-foreground">{name}</dt>
              <dd className="font-mono text-sm leading-6 wrap-anywhere">{value}</dd>
            </div>
          ),
      )}
    </dl>
  );
}
