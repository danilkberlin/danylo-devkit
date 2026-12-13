"use client";

import { CircleCheckIcon, CircleXIcon, InfoIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import {
  compareHash,
  formatHash,
  type Hash,
  type HashComparison,
  type HashFormat,
  isWeakHash,
} from "@devkit/tools-security";

import { CopyButton } from "@/components/tool/actions/buttons";
import { Field } from "@/components/tool/field";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

const STATES = {
  match: { Icon: CircleCheckIcon, className: "text-success" },
  mismatch: { Icon: CircleXIcon, className: "text-destructive" },
  "not-calculated": { Icon: InfoIcon, className: "text-info" },
  invalid: { Icon: InfoIcon, className: "text-info" },
} as const;

interface HashResultsProps {
  hashes: readonly Hash[] | null;
  /** The hashes are HMACs. */
  hmac: boolean;
  format: HashFormat;
  expected: string;
  onExpectedChange: (expected: string) => void;
}

/** The calculated hashes, and whether an expected one is among them. */
export function HashResults({
  hashes,
  hmac,
  format,
  expected,
  onExpectedChange,
}: HashResultsProps) {
  const t = useTranslations("hashGenerator");

  return (
    <div className="flex flex-col gap-5 rounded-lg border p-4 md:h-full md:overflow-y-auto">
      <div className="flex flex-col gap-2">
        <Field label={t("expected")}>
          {(ids) => (
            <Input
              {...ids}
              value={expected}
              onChange={(event) => {
                onExpectedChange(event.target.value);
              }}
              placeholder={t("expectedPlaceholder")}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="font-mono"
            />
          )}
        </Field>
        <div aria-live="polite">
          {hashes && expected.trim() !== "" && (
            <Comparison comparison={compareHash(expected, hashes)} />
          )}
        </div>
      </div>
      {hashes ? (
        <ul aria-label={t("hashes")} className="flex flex-col gap-4">
          {hashes.map(({ algorithm, bytes }) => {
            const text = formatHash(bytes, format);
            return (
              <li key={algorithm}>
                <div className="flex min-h-8 flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">
                    {hmac ? t("hmacName", { algorithm }) : algorithm}
                  </span>
                  {isWeakHash(algorithm) && <Badge variant="warning">{t("weak")}</Badge>}
                  <CopyButton
                    text={text}
                    aria-label={t("copyHash", { algorithm })}
                    variant="ghost"
                    size="sm"
                    className="ml-auto"
                  />
                </div>
                <p className="font-mono text-sm wrap-anywhere">{text}</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-muted-foreground">{t("empty")}</p>
      )}
    </div>
  );
}

function Comparison({ comparison }: { comparison: HashComparison }) {
  const t = useTranslations("hashGenerator");
  const format = useFormatter();
  const { Icon, className } = STATES[comparison.status];

  const text = () => {
    switch (comparison.status) {
      case "match":
        return t("match", { algorithm: comparison.algorithm });
      case "mismatch":
        return t("mismatch");
      case "not-calculated":
        return t("notCalculated", {
          algorithms: format.list(comparison.algorithms, { type: "disjunction" }),
        });
      case "invalid":
        return t("invalidExpected");
    }
  };

  return (
    <p className="flex items-start gap-2 text-sm">
      <Icon className={`mt-0.5 size-4 shrink-0 ${className}`} aria-hidden="true" />
      {text()}
    </p>
  );
}
