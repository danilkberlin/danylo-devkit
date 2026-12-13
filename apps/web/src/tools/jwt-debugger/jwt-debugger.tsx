"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { offsetAt, type Position, problemsOf } from "@devkit/core";
import { Editor, type EditorHandle } from "@devkit/editor";
import { decodeJwt, type Jwt } from "@devkit/tools-security";

import { ResetButton, SampleButton } from "@/components/tool/actions/buttons";
import { ToolLayout } from "@/components/tool/tool-layout";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PaneName } from "@/components/workspace/split-pane";
import { useCommand } from "@/hooks/use-command";
import { useRunShortcut } from "@/hooks/use-shortcut";
import { useToolSettings } from "@/hooks/use-tool-settings";
import { type Run, timed } from "@/lib/timed";

import { DecodedToken } from "./decoded-token";
import { markParts } from "./parts";
import { SAMPLE_SECRET, SAMPLE_TOKEN } from "./sample";
import { CLOCK_SKEWS, LOCAL_TIME, settingsStore } from "./settings";
import { useVerification } from "./use-verification";
import { VerifyPanel } from "./verify-panel";

type View = "decode" | "verify";

const TIME_ZONES = [LOCAL_TIME, "UTC", ...Intl.supportedValuesOf("timeZone")].filter(
  (zone, index, all) => all.indexOf(zone) === index,
);

const EDITOR_CLASSES =
  "h-72 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 md:h-full";

export default function JwtDebugger() {
  const t = useTranslations("jwtDebugger");
  const editor = useRef<EditorHandle>(null);
  // Not `useToolInput`: a token is a credential, so there is no offer to save it.
  const [input, setInput] = useState("");
  const [decoded, setDecoded] = useState<Run<Jwt> | null>(null);
  const [view, setView] = useState<View>("decode");
  const [pane, setPane] = useState<PaneName>("first");
  const settings = useToolSettings(settingsStore);

  const jwt = decoded?.result.ok ? decoded.result.value : null;
  const verification = useVerification(jwt);

  const changeInput = (text: string) => {
    setInput(text);
    const run = text.trim() === "" ? null : timed(() => decodeJwt(text));
    setDecoded(run);
    editor.current?.setDiagnostics(
      (run ? problemsOf(run.result) : []).flatMap(({ line, column = 1, severity, message }) => {
        if (line === undefined) return [];
        const from = offsetAt(text, { line, column });
        return [{ from, to: from + 1, severity, message }];
      }),
    );
  };

  const load = (token: string, key: string) => {
    changeInput(token);
    verification.setKey(key);
    verification.setEncoding("text");
  };

  const verify = () => {
    setView("verify");
    setPane("second");
    verification.verify();
  };

  const goTo = (position: Position) => {
    // The editor can't take focus while its pane is hidden.
    flushSync(() => {
      setPane("first");
    });
    editor.current?.goTo(position);
  };

  useRunShortcut(verify, t("verifyButton"));
  useCommand({ id: "jwt-debugger.verify", label: t("verifyCommand"), run: verify });

  const skewLabel = (seconds: number) => {
    if (seconds === 0) return t("skewNone");
    return seconds < 60
      ? t("skewSeconds", { seconds })
      : t("skewMinutes", { minutes: seconds / 60 });
  };

  return (
    <ToolLayout
      id="jwt-debugger"
      toolbar={
        <>
          <Select
            value={settings.timeZone}
            onValueChange={(timeZone) => {
              settingsStore.set({ timeZone });
            }}
          >
            <SelectTrigger aria-label={t("timeZone")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIME_ZONES.map((zone) => (
                <SelectItem key={zone} value={zone}>
                  {zone === LOCAL_TIME ? t("localTime") : zone}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={String(settings.clockSkew)}
            onValueChange={(value) => {
              settingsStore.set({ clockSkew: CLOCK_SKEWS.find((skew) => String(skew) === value) });
            }}
          >
            <SelectTrigger aria-label={t("clockSkew")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CLOCK_SKEWS.map((skew) => (
                <SelectItem key={skew} value={String(skew)}>
                  {skewLabel(skew)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SampleButton
            onLoad={() => {
              load(SAMPLE_TOKEN, SAMPLE_SECRET);
              setPane("second");
            }}
          />
          <ResetButton
            disabled={input === "" && verification.key === ""}
            onReset={() => {
              load("", "");
              setView("decode");
              setPane("first");
            }}
          />
        </>
      }
      input={{
        label: t("token"),
        content: (
          <Editor
            ref={editor}
            aria-label={t("tokenLabel")}
            placeholder={t("placeholder")}
            value={input}
            onChange={changeInput}
            wrap
            marks={markParts}
            className={EDITOR_CLASSES}
          />
        ),
      }}
      result={{
        label: t("result"),
        content: (
          <Tabs
            value={view}
            onValueChange={(value) => {
              setView(value as View);
            }}
            className="md:h-full"
          >
            <TabsList aria-label={t("view")}>
              <TabsTrigger value="decode">{t("decode")}</TabsTrigger>
              <TabsTrigger value="verify">{t("verify")}</TabsTrigger>
            </TabsList>
            <TabsContent
              value="decode"
              className="min-h-0 overflow-y-auto rounded-lg border p-4 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {jwt ? (
                <DecodedToken
                  jwt={jwt}
                  settings={settings}
                  onVerify={() => {
                    setView("verify");
                  }}
                />
              ) : (
                <p className="text-muted-foreground">{t("decodeEmpty")}</p>
              )}
            </TabsContent>
            <TabsContent
              value="verify"
              className="min-h-0 overflow-y-auto rounded-lg border p-4 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {jwt ? (
                <VerifyPanel jwt={jwt} verification={verification} />
              ) : (
                <p className="text-muted-foreground">{t("verifyEmpty")}</p>
              )}
            </TabsContent>
          </Tabs>
        ),
      }}
      activePane={pane}
      onActivePaneChange={setPane}
      status={{ run: decoded, idle: t("idle"), onSelectPosition: goTo }}
    />
  );
}
