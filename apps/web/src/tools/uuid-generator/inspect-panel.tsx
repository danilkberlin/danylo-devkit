"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, problemsOf } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import { formatTime, inspectUuid, type UuidInfo } from "@devkit/tools-security";

import { CopyButton, ResetButton, SampleButton } from "@/components/tool/actions/buttons";
import { ToolLayout } from "@/components/tool/tool-layout";
import type { PaneName } from "@/components/workspace/split-pane";
import { type Run, timed } from "@/lib/timed";

/** The example for version 7 of RFC 9562. */
const SAMPLE = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f";

const VARIANTS = {
  rfc: "variantRfc",
  ncs: "variantNcs",
  microsoft: "variantMicrosoft",
  reserved: "variantReserved",
} as const satisfies Record<UuidInfo["variant"], string>;

const KNOWN_VERSIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** A UUID on the left, what it says about itself on the right. */
export function InspectPanel() {
  const t = useTranslations("uuidGenerator");
  const editor = useRef<EditorHandle>(null);
  const [input, setInput] = useState("");
  const [run, setRun] = useState<Run<UuidInfo> | null>(null);
  const [pane, setPane] = useState<PaneName>("first");
  const info = run?.result.ok ? run.result.value : null;

  const changeInput = (text: string) => {
    setInput(text);
    const next = text.trim() === "" ? null : timed(() => inspectUuid(text));
    setRun(next);
    editor.current?.setDiagnostics(
      (next ? problemsOf(next.result) : []).flatMap(({ line, column = 1, severity, message }) => {
        if (line === undefined) return [];
        const from = offsetAt(text, { line, column });
        return [{ from, to: from + 1, severity, message }];
      }),
    );
  };

  return (
    <ToolLayout
      id="uuid-generator"
      toolbar={
        <>
          <CopyButton text={info?.uuid ?? ""} label={t("copyUuid")} />
          <SampleButton
            onLoad={() => {
              changeInput(SAMPLE);
              setPane("second");
            }}
          />
          <ResetButton
            disabled={input === ""}
            onReset={() => {
              changeInput("");
              setPane("first");
            }}
          />
        </>
      }
      input={{
        label: t("input"),
        content: (
          <Editor
            ref={editor}
            aria-label={t("inputLabel")}
            placeholder={t("inputPlaceholder")}
            value={input}
            onChange={changeInput}
            wrap
            className="h-40 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full"
          />
        ),
      }}
      result={{
        label: t("details"),
        content: (
          <div className="rounded-lg border p-4 md:h-full md:overflow-y-auto">
            {info ? (
              <Details info={info} />
            ) : (
              <p className="text-muted-foreground">{t("inspectEmpty")}</p>
            )}
          </div>
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      status={{
        run,
        idle: t("inspectIdle"),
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

function Details({ info }: { info: UuidInfo }) {
  const t = useTranslations("uuidGenerator");
  const { uuid, variant, version, special, time, clockSequence, node } = info;
  const known = KNOWN_VERSIONS.find((option) => option === version);

  return (
    <dl className="flex flex-col gap-4">
      <Row label={t("uuid")}>
        <span className="font-mono">{uuid}</span>
      </Row>
      {special && <Row label={t("version")}>{t(special)}</Row>}
      {version !== undefined && (
        <Row label={t("version")}>{known ? t(`about${known}`) : t("aboutOther", { version })}</Row>
      )}
      {!special && <Row label={t("variant")}>{t(VARIANTS[variant])}</Row>}
      {time !== undefined && (
        <Row label={t("time")}>
          <span className="font-mono">{new Date(time).toISOString()}</span>
          <br />
          {formatTime(time / 1000, new Intl.DateTimeFormat().resolvedOptions().timeZone)}
        </Row>
      )}
      {clockSequence !== undefined && (
        <Row label={t("clockSequence")}>
          <span className="font-mono">{clockSequence}</span>
        </Row>
      )}
      {node && (
        <Row label={t("node")}>
          <span className="font-mono">{node.address}</span>
          <br />
          {t(node.random ? "nodeRandom" : "nodeMac")}
        </Row>
      )}
    </dl>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}
