import { err, ok, positionAt, type Result } from "@devkit/core";

import { scanPattern } from "./scan";

/** All flags of JavaScript, in the order in which `RegExp.flags` has them. */
export const REGEX_FLAGS = ["d", "g", "i", "m", "s", "u", "v", "y"] as const;
export type RegexFlag = (typeof REGEX_FLAGS)[number];

/** Creates the regular expression, or says what is wrong with the pattern or the flags. */
export function compileRegex(pattern: string, flags: string): Result<RegExp> {
  for (const [i, flag] of [...flags].entries()) {
    if (!REGEX_FLAGS.some((known) => known === flag)) {
      return err({
        code: "unknown-flag",
        message: `JavaScript has no flag “${flag}”.`,
        hint: `The flags are ${REGEX_FLAGS.join(", ")}.`,
      });
    }
    if (flags.indexOf(flag) < i) {
      return err({
        code: "repeated-flag",
        message: `The flag “${flag}” is there twice.`,
        hint: "Remove one of them.",
      });
    }
  }
  if (flags.includes("u") && flags.includes("v")) {
    return err({
      code: "conflicting-flags",
      message: "The flags “u” and “v” can't be used together.",
      hint: "Use only “v”: it can do everything that “u” can, and more.",
    });
  }

  try {
    return ok(new RegExp(pattern, flags));
  } catch (error) {
    return invalidPattern(pattern, flags, error);
  }
}

function invalidPattern(pattern: string, flags: string, error: unknown) {
  const { problem } = scanPattern(pattern, flags);
  if (problem) {
    const { index, message, hint } = problem;
    return err({ code: "invalid-pattern", message, hint, ...positionAt(pattern, index) });
  }
  // Each browser has its own words. Chrome and Safari repeat the pattern before them.
  const reason = (error instanceof Error ? error.message : String(error))
    .replace(/^Invalid regular expression: (?:\/.*\/[a-z]*: )?/s, "")
    .replace(/\.$/, "");
  const isStrict = flags.includes("u") || flags.includes("v");
  return err({
    code: "invalid-pattern",
    message: `The pattern is not valid: ${reason}.`,
    ...(isStrict && {
      hint: "With the flags “u” and “v”, only special characters can have a “\\” before them, and “{”, “}” and “]” need one.",
    }),
  });
}
