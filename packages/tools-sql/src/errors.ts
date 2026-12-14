import { type Err, err, positionAt } from "@devkit/core";

/** Longest input, in characters. Beyond it, a single long statement can take more memory than browsers have. */
export const MAX_LENGTH = 1024 * 1024;

/** A problem at an offset of the input. */
export class SqlError extends Error {
  constructor(
    readonly code: string,
    readonly offset: number,
    message: string,
    readonly hint: string,
  ) {
    super(message);
  }
}

export const toErr = (text: string, { code, message, hint, offset }: SqlError): Err =>
  err({ code, message, hint, ...positionAt(text, offset) });

/** Problems that don't depend on what the SQL says. */
export function checkSize(text: string): Err | null {
  if (text.trim() === "") {
    return err({
      code: "empty-input",
      message: "There is no SQL to read.",
      hint: "Paste or type some SQL first.",
      line: 1,
      column: 1,
    });
  }
  if (text.length > MAX_LENGTH) {
    return err({
      code: "too-large",
      message: `The SQL is larger than ${MAX_LENGTH / 1024 / 1024} MB.`,
      hint: "Use a part of it.",
    });
  }
  return null;
}
