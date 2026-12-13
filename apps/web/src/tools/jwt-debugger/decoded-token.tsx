"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { formatTime, type Jwt, listClaims } from "@devkit/tools-security";

import { CopyButton } from "@/components/tool/actions/buttons";
import { Button } from "@/components/ui/button";
import { resolveTimeZone } from "@/lib/time-zone";
import { cn } from "@/lib/utils";

import { PART_COLORS } from "./parts";
import type { Settings } from "./settings";
import { ValidityBadge } from "./validity-badge";

/** The content of a token. It says clearly that nothing here is verified. */
export function DecodedToken({
  jwt,
  settings,
  onVerify,
}: {
  jwt: Jwt;
  settings: Settings;
  onVerify: () => void;
}) {
  const t = useTranslations("jwtDebugger");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <ValidityBadge payload={jwt.payload.value} clockSkew={settings.clockSkew} />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2">
          <TriangleAlertIcon className="size-4 shrink-0 text-warning" aria-hidden="true" />
          <p className="min-w-0 flex-1 basis-48">{t("notVerified")}</p>
          <Button variant="outline" size="sm" onClick={onVerify}>
            {t("goToVerify")}
          </Button>
        </div>
      </div>
      <TokenPart jwt={jwt} name="header" timeZone={settings.timeZone} />
      <TokenPart jwt={jwt} name="payload" timeZone={settings.timeZone} />
    </div>
  );
}

function TokenPart({
  jwt,
  name,
  timeZone,
}: {
  jwt: Jwt;
  name: "header" | "payload";
  timeZone: string;
}) {
  const t = useTranslations("jwtDebugger");
  const headingId = useId();
  const part = jwt[name];
  const claims = listClaims(part, name);
  const zone = resolveTimeZone(timeZone);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 id={headingId} className={cn("font-semibold", PART_COLORS[name])}>
          {t(name)}
        </h2>
        <CopyButton
          size="sm"
          text={part.json}
          label={t(name === "header" ? "copyHeader" : "copyPayload")}
        />
      </div>
      <pre className="rounded-lg border bg-muted/50 p-3 font-mono wrap-anywhere whitespace-pre-wrap">
        {part.json}
      </pre>
      {claims.length > 0 && (
        <table
          aria-label={t(name === "header" ? "headerFields" : "payloadClaims")}
          className="w-full table-fixed text-left"
        >
          <thead className="text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="w-1/4 py-1.5 pr-3 font-medium">
                {t(name === "header" ? "field" : "claim")}
              </th>
              <th scope="col" className="py-1.5 font-medium">
                {t("value")}
              </th>
            </tr>
          </thead>
          <tbody>
            {claims.map((claim, index) => {
              const time = claim.time === undefined ? null : formatTime(claim.time, zone);
              return (
                // Names can repeat in a broken token.
                <tr key={index} className="border-b align-top last:border-0">
                  <th scope="row" className="py-2 pr-3 font-mono font-medium wrap-anywhere">
                    {claim.name}
                  </th>
                  <td className="py-2">
                    <div className="font-mono wrap-anywhere whitespace-pre-wrap">{claim.text}</div>
                    {time && <div>{time}</div>}
                    {claim.explanation && (
                      <div className="text-muted-foreground">{claim.explanation}</div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
