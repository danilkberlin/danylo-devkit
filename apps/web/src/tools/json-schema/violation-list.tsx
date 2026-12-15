"use client";

import { CircleCheckIcon, OctagonXIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Validation, Violation } from "@devkit/tools-json";

interface ViolationListProps {
  /** `null` before the first check. */
  validation: Validation | null;
  /** Goes to the place in the JSON. */
  onSelect: (violation: Violation) => void;
}

/** Whether the JSON matches the schema, and each rule that it breaks. */
export function ViolationList({ validation, onSelect }: ViolationListProps) {
  const t = useTranslations("jsonSchema");
  const { valid, violations, count } = validation ?? { valid: true, violations: [], count: 0 };
  const Icon = valid ? CircleCheckIcon : OctagonXIcon;

  return (
    <div className="flex flex-col gap-2">
      {/* Always there, so that screen readers notice when the text changes. */}
      <p aria-live="polite" className="flex items-center gap-2 font-medium">
        {validation && (
          <>
            <Icon
              className={`size-4 shrink-0 ${valid ? "text-success" : "text-destructive"}`}
              aria-hidden="true"
            />
            {valid ? t("valid") : t("invalid", { count })}
          </>
        )}
      </p>
      {count > violations.length && (
        <p className="text-sm text-muted-foreground">
          {t("tooMany", { limit: violations.length })}
        </p>
      )}
      {violations.length > 0 && (
        <ul
          aria-label={t("violations")}
          className="max-h-80 overflow-y-auto rounded-lg border text-sm"
        >
          {violations.map((violation, index) => (
            <li key={index} className="border-b last:border-b-0">
              <button
                type="button"
                className="flex w-full flex-col gap-1 px-3 py-2 text-left outline-none hover:bg-muted/50 focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                onClick={() => {
                  onSelect(violation);
                }}
              >
                <span className="wrap-anywhere">{violation.message}</span>
                <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <code className="wrap-anywhere">{violation.path}</code>
                  <span>{t("line", { line: violation.line ?? 1 })}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
