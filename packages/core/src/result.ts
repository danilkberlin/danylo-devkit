export type Severity = "error" | "warning" | "info";

/** A problem to show the user: what is wrong, where, and how to fix it. */
export interface ToolError {
  /** Stable kebab-case identifier, e.g. `trailing-comma`. */
  code: string;
  message: string;
  /** How to fix it. */
  hint?: string;
  /** 1-based position in the input. */
  line?: number;
  /** 1-based, in UTF-16 code units, like JavaScript strings and the editor. */
  column?: number;
  severity: Severity;
}

export interface Ok<T> {
  ok: true;
  value: T;
  /** Problems that didn't prevent a result. */
  warnings: ToolError[];
}

export interface Err {
  ok: false;
  error: ToolError;
}

/** What every tool function returns. Bad user input is an `Err`, never an exception. */
export type Result<T> = Ok<T> | Err;

export function ok<T>(value: T, warnings: ToolError[] = []): Ok<T> {
  return { ok: true, value, warnings };
}

export function err(error: Omit<ToolError, "severity">): Err {
  return { ok: false, error: { ...error, severity: "error" } };
}

/** All problems of a result: its error, or its warnings. */
export function problemsOf(result: Result<unknown>): ToolError[] {
  return result.ok ? result.warnings : [result.error];
}
