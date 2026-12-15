import { positionAt, type ToolError } from "@devkit/core";

import { scanPattern } from "./scan";

/** Long enough for large texts, and short enough to wait for. */
export const REGEX_TIMEOUT_MS = 2000;

/**
 * Says why a pattern was stopped, in place of the general error `timeout` of the runner. The
 * position is in the pattern.
 */
export function explainTimeout(
  { pattern, flags }: { pattern: string; flags: string },
  timeoutMs: number,
): ToolError {
  const { nested } = scanPattern(pattern, flags);
  return {
    code: "regex-timeout",
    message: `Stopped after ${timeoutMs / 1000} seconds: the pattern needs too many steps for this text.`,
    hint: nested
      ? `The likely reason is “${pattern.slice(nested.start, nested.end)}”: it repeats something that can repeat itself. If there is no match, the engine tries every way to divide the text between the two, and each character can double their number. This is called catastrophic backtracking. Repeat only one of them, or begin each repetition with a character that the rest can't match.`
      : "The engine tries every way in which the pattern could match. That takes long if neighbouring parts, such as “.*.*”, or the alternatives of a repeated group can match the same characters. Make them more exact, or use a shorter text.",
    severity: "error",
    ...(nested && positionAt(pattern, nested.start)),
  };
}
