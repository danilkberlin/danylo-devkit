import { err, ok, positionAt, type Result, type ToolError } from "@devkit/core";

/** One argument of the command, after quotes and escapes are removed. */
export interface Word {
  value: string;
  /** Where the word starts in the command, in UTF-16 code units. */
  start: number;
}

/** Longer commands are not something that a person pastes. */
export const MAX_COMMAND_LENGTH = 5_000_000;

/**
 * Splits a command into words as a shell would. Reads Bash, with `'…'`, `"…"`, `$'…'`, `\` and
 * line continuations, and the Windows `cmd` form that browsers copy, with `^` and `"…"`.
 * Variables are not expanded. Only the first command is read: a pipe or a `;` ends it.
 */
export function splitCommand(command: string): Result<Word[]> {
  if (command.length > MAX_COMMAND_LENGTH) {
    return err({
      code: "too-long",
      message: `The command is longer than ${MAX_COMMAND_LENGTH.toLocaleString("en")} characters.`,
    });
  }
  return isCmd(command) ? splitCmd(command) : splitBash(command);
}

/**
 * Chrome's “Copy as cURL (cmd)” escapes every quote with `^`, starting with the one around the URL,
 * and ends continued lines with `^`. A `^"` further on can be text in quotes of Bash.
 */
const isCmd = (command: string) =>
  /^\s*(?:\$\s+)?curl(?:\.exe)?\s+\^"/i.test(command) || /\s\^\r?\n/.test(command);

const SIMPLE_ESCAPES: Record<string, string> = {
  a: "\x07",
  b: "\b",
  e: "\x1b",
  E: "\x1b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
  v: "\v",
  "\\": "\\",
  "'": "'",
  '"': '"',
  "?": "?",
};

function splitBash(command: string): Result<Word[]> {
  const words: Word[] = [];
  const warnings: ToolError[] = [];
  const warn = (warning: Omit<ToolError, "severity" | "line" | "column">, index: number) => {
    if (warnings.some(({ code }) => code === warning.code)) return;
    warnings.push({ ...warning, severity: "warning", ...positionAt(command, index) });
  };
  let current: Word | null = null;
  const append = (text: string, start: number) => {
    current ??= { value: "", start };
    current.value += text;
  };
  const finish = () => {
    if (current) words.push(current);
    current = null;
  };

  let index = 0;
  // A prompt that was copied with the command, as in “$ curl …”.
  const prompt = /^\s*\$\s+/.exec(command);
  if (prompt) index = prompt[0].length;

  while (index < command.length) {
    const char = command[index] as string;
    if (char === "\\" && /^\\\r?\n/.test(command.slice(index, index + 3))) {
      index += command[index + 1] === "\r" ? 3 : 2;
    } else if (/\s/.test(char)) {
      finish();
      index++;
    } else if (char === "#" && current === null) {
      // A comment, until the end of the line.
      while (index < command.length && command[index] !== "\n") index++;
    } else if (/[|;&<>]/.test(char)) {
      finish();
      const rest = command.slice(index).trim();
      warn(
        {
          code: "rest-ignored",
          message: `Only the curl command is read. Everything from “${rest.slice(0, 20)}${rest.length > 20 ? "…" : ""}” on is left out.`,
          hint: "Pipes, redirects and other commands are not part of the request.",
        },
        index,
      );
      break;
    } else if (char === "\\") {
      append(command[index + 1] ?? "", index);
      index += 2;
    } else if (char === "'") {
      const end = command.indexOf("'", index + 1);
      if (end === -1) return unclosed(command, index, "'");
      append(command.slice(index + 1, end), index);
      index = end + 1;
    } else if (char === "$" && command[index + 1] === "'") {
      const read = readAnsiC(command, index + 2);
      if (read === null) return unclosed(command, index, "'");
      append(read.text, index);
      index = read.end;
    } else if (char === '"') {
      const start = index;
      let text = "";
      index++;
      while (index < command.length && command[index] !== '"') {
        const inner = command[index] as string;
        if (inner === "\\" && /[$`"\\\n]/.test(command[index + 1] ?? "")) {
          if (command[index + 1] !== "\n") text += command[index + 1];
          index += 2;
          continue;
        }
        if (inner === "$" && /[\w{]/.test(command[index + 1] ?? "")) {
          warn(variableWarning(command, index), index);
        }
        text += inner;
        index++;
      }
      if (index >= command.length) return unclosed(command, start, '"');
      append(text, start);
      index++;
    } else {
      if (char === "$" && /[\w{(]/.test(command[index + 1] ?? "")) {
        warn(variableWarning(command, index), index);
      }
      append(char, index);
      index++;
    }
  }
  finish();
  return ok(words, warnings);
}

/** Reads `$'…'` from after the quote. Returns `null` if it doesn't end. */
function readAnsiC(command: string, from: number): { text: string; end: number } | null {
  let text = "";
  let index = from;
  while (index < command.length) {
    const char = command[index] as string;
    if (char === "'") return { text, end: index + 1 };
    if (char !== "\\") {
      text += char;
      index++;
      continue;
    }
    const next = command[index + 1] ?? "";
    const simple = SIMPLE_ESCAPES[next];
    const code = /^(?:x([\da-fA-F]{1,2})|u([\da-fA-F]{1,4})|U([\da-fA-F]{1,8})|([0-7]{1,3}))/.exec(
      command.slice(index + 1),
    );
    if (simple !== undefined) {
      text += simple;
      index += 2;
    } else if (code) {
      const [whole, hex, u4, u8, octal] = code;
      const value =
        (hex ?? u4 ?? u8)
          ? Number.parseInt((hex ?? u4 ?? u8) as string, 16)
          : Number.parseInt(octal as string, 8);
      text += String.fromCodePoint(Math.min(value, 0x10ffff));
      index += 1 + whole.length;
    } else {
      text += `\\${next}`;
      index += 2;
    }
  }
  return null;
}

/**
 * The `cmd` form: `^` escapes the next character and continues lines, `"…"` quotes, and `\"` is
 * a quote inside them, as programs on Windows read their arguments.
 */
function splitCmd(command: string): Result<Word[]> {
  const words: Word[] = [];
  let current: Word | null = null;
  let quoted = false;
  let quoteStart = 0;
  const append = (text: string, start: number) => {
    current ??= { value: "", start };
    current.value += text;
  };

  for (let index = 0; index < command.length;) {
    const char = command[index] as string;
    if (char === "^") {
      const next = command[index + 1] ?? "";
      if (next === "\r" || next === "\n") {
        index += command.slice(index + 1, index + 3) === "\r\n" ? 3 : 2;
        continue;
      }
      // An escaped character is read as if it stood there alone: `^"` is still a quote.
      index++;
      continue;
    }
    if (char === "\\" && /^\\+\^?"/.test(command.slice(index))) {
      const slashes = /^\\+/.exec(command.slice(index))?.[0].length ?? 1;
      const afterSlashes = index + slashes + (command[index + slashes] === "^" ? 1 : 0);
      append("\\".repeat(Math.floor(slashes / 2)), index);
      if (slashes % 2 === 1) {
        append('"', index);
        index = afterSlashes + 1;
      } else {
        index += slashes;
      }
      continue;
    }
    if (char === '"') {
      if (!quoted) quoteStart = index;
      quoted = !quoted;
      append("", index);
      index++;
      continue;
    }
    if (!quoted && /\s/.test(char)) {
      if (current) words.push(current);
      current = null;
      index++;
      continue;
    }
    append(char, index);
    index++;
  }
  if (quoted) return unclosed(command, quoteStart, '"');
  if (current) words.push(current);
  return ok(words);
}

const unclosed = (command: string, index: number, quote: string) =>
  err({
    code: "unclosed-quote",
    message: `The ${quote} has no closing ${quote}.`,
    hint: "Copy the whole command, or add the missing quote.",
    ...positionAt(command, index),
  });

const variableWarning = (command: string, index: number) => {
  const name = /^\$(?:\{[^}]*\}|\(|\w+)/.exec(command.slice(index))?.[0] ?? "$";
  return {
    code: "shell-variable",
    message: `“${name}” is a shell variable or command. It is kept as text, not replaced by its value.`,
    hint: "Replace it with the value before you convert the command.",
  };
};
