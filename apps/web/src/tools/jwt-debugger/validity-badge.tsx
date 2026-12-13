"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";

import { checkValidity, type Jwt, type ValidityState } from "@devkit/tools-security";

import { Badge } from "@/components/ui/badge";

const STATES = {
  valid: { variant: "info", label: "stateValid" },
  expired: { variant: "destructive", label: "stateExpired" },
  "not-yet-valid": { variant: "warning", label: "stateNotYetValid" },
  "no-expiry": { variant: "warning", label: "stateNoExpiry" },
  unknown: { variant: "warning", label: "stateUnknown" },
} as const satisfies Record<ValidityState, unknown>;

/** Whether the token may be used now, judging only by its times. Updates every second. */
export function ValidityBadge({
  payload,
  clockSkew,
}: {
  payload: Jwt["payload"]["value"];
  clockSkew: number;
}) {
  const t = useTranslations("jwtDebugger");
  const format = useFormatter();
  const now = useNow({ updateInterval: 1000 });
  const state = checkValidity(payload, { now: now.getTime(), clockSkew });
  const { variant, label } = STATES[state];

  /** Such as “in 3 hours”. Empty when the claim is too large for a date. */
  const relative = (claim: "exp" | "nbf") => {
    const date = new Date(Number(payload[claim]) * 1000);
    return Number.isNaN(date.getTime()) ? "" : format.relativeTime(date, now);
  };
  const details = {
    valid: () => t("expires", { time: relative("exp") }),
    expired: () => t("expired", { time: relative("exp") }),
    "not-yet-valid": () => t("starts", { time: relative("nbf") }),
    "no-expiry": () => t("noExpiryHint"),
    unknown: () => t("unknownHint"),
  }[state];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={variant}>{t(label)}</Badge>
      <span className="text-muted-foreground">{details()}</span>
    </div>
  );
}
