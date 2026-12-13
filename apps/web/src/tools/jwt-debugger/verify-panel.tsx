"use client";

import { ShieldCheckIcon, ShieldXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { problemsOf } from "@devkit/core";
import { type Jwt, type SecretEncoding, usesSecret } from "@devkit/tools-security";

import { Problem } from "@/components/tool/status-panel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import type { useVerification } from "./use-verification";

const ENCODINGS = { text: "encodingText", base64: "encodingBase64" } as const;

/** The key and whether the signature matches it. */
export function VerifyPanel({
  jwt,
  verification,
}: {
  jwt: Jwt;
  verification: ReturnType<typeof useVerification>;
}) {
  const t = useTranslations("jwtDebugger");
  const keyId = useId();
  const hintId = useId();
  const { key, setKey, encoding, setEncoding, verify, result } = verification;
  const { alg } = jwt.header.value;
  const secret = usesSecret(alg);

  return (
    <div className="flex flex-col gap-4">
      {typeof alg === "string" && <p>{t("algorithm", { alg })}</p>}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor={keyId}>{t(secret ? "secret" : "publicKey")}</Label>
          {secret && (
            <Select
              value={encoding}
              onValueChange={(value) => {
                setEncoding(value as SecretEncoding);
              }}
            >
              <SelectTrigger size="sm" aria-label={t("encoding")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(ENCODINGS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {t(label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <Textarea
          id={keyId}
          value={key}
          onChange={(event) => {
            setKey(event.target.value);
          }}
          placeholder={secret ? undefined : t("publicKeyPlaceholder")}
          aria-describedby={hintId}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="max-h-56 min-h-24 font-mono wrap-anywhere"
        />
        <p id={hintId} className="text-muted-foreground">
          {t("keyPrivacy")}
        </p>
      </div>
      <Button className="self-start" onClick={verify}>
        {t("verifyButton")}
      </Button>
      <div aria-live="polite" className="flex flex-col gap-3">
        {result?.ok && <Outcome verified={result.value.verified} alg={result.value.alg} />}
        {result &&
          problemsOf(result).map((problem) => <Problem key={problem.code} problem={problem} />)}
      </div>
    </div>
  );
}

function Outcome({ verified, alg }: { verified: boolean; alg: string }) {
  const t = useTranslations("jwtDebugger");
  const Icon = verified ? ShieldCheckIcon : ShieldXIcon;

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border px-3 py-2",
        verified ? "border-success/40 bg-success/10" : "border-destructive/40 bg-destructive/10",
      )}
    >
      <Icon
        className={cn("mt-0.5 size-5 shrink-0", verified ? "text-success" : "text-destructive")}
        aria-hidden="true"
      />
      <div>
        <p className="font-semibold">{t(verified ? "verified" : "mismatch")}</p>
        <p>{verified ? t("verifiedHint", { alg }) : t("mismatchHint")}</p>
      </div>
    </div>
  );
}
