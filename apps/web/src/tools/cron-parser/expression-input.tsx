"use client";

import { cn } from "cn";
import type { ComponentProps, Ref } from "react";
import { useRef } from "react";

import type { CronFieldCheck, CronFieldName } from "@devkit/tools-devops";

import { Input } from "@/components/ui/input";

interface ExpressionInputProps extends Omit<ComponentProps<typeof Input>, "value" | "onChange"> {
  value: string;
  onValueChange: (value: string) => void;
  /** The fields to highlight. Empty when the text can't be split into fields. */
  checks: readonly CronFieldCheck[];
  activeField: CronFieldName;
  /** Called when the cursor gets into another field. */
  onFieldChange: (name: CronFieldName) => void;
  ref: Ref<HTMLInputElement>;
}

/** A text field that marks the fields of the expression behind its text. */
export function ExpressionInput({
  value,
  onValueChange,
  checks,
  activeField,
  onFieldChange,
  className,
  ...props
}: ExpressionInputProps) {
  const marks = useRef<HTMLDivElement>(null);
  // All fields of a shortcut such as @daily are at the same place.
  const fields = checks[0]?.start === checks[1]?.start ? [] : checks;

  return (
    <div className="relative">
      <div
        ref={marks}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg border border-transparent px-2.5 py-1 font-mono text-base whitespace-pre text-transparent md:text-sm"
      >
        {fields.map(({ name, start, end, result }, index) => (
          <span key={name}>
            {value.slice(fields[index - 1]?.end ?? 0, start)}
            <span
              data-field={name}
              data-active={name === activeField}
              className={cn(
                "rounded-sm py-0.5",
                name === activeField ? "bg-primary/20" : "bg-muted",
                !result.ok && "bg-destructive/20",
              )}
            >
              {value.slice(start, end)}
            </span>
          </span>
        ))}
      </div>
      <Input
        {...props}
        value={value}
        onChange={(event) => {
          onValueChange(event.target.value);
        }}
        onSelect={({ currentTarget }) => {
          const cursor = currentTarget.selectionStart ?? 0;
          const field = fields.find(({ start, end }) => start <= cursor && cursor <= end);
          if (field) onFieldChange(field.name);
        }}
        onScroll={({ currentTarget }) => {
          if (marks.current) marks.current.scrollLeft = currentTarget.scrollLeft;
        }}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className={cn("relative font-mono", className)}
      />
    </div>
  );
}
