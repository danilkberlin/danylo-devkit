import { err, ok, type Result, type ToolError } from "@devkit/core";

/** Longest file, in characters. */
export const MAX_ENV_LENGTH = 1_000_000;

export type EnvQuote = "'" | '"' | "`";

/** A variable that is set in a file. */
export interface EnvEntry {
  name: string;
  /** As dotenv reads it: without quotes, and with `\n` as a line break in double quotes. */
  value: string;
  quote: EnvQuote | null;
  /** Whether `export` is in front of the name. */
  exported: boolean;
  /** Names in `${NAME}`, each once. The value keeps them as written, like in dotenv. */
  references: string[];
  /** Where the name is, 1-based. */
  line: number;
  column: number;
  /**
   * Where the value is, with its quotes and the comment after it: string indexes of the text, in
   * which every line break counts as one character.
   */
  start: number;
  end: number;
}

export interface EnvDuplicate {
  name: string;
  /** Every line that sets the variable. The last one counts. */
  lines: number[];
}

export interface EnvFile {
  /** In the order of the file, with all duplicates. */
  entries: EnvEntry[];
  duplicates: EnvDuplicate[];
}

// These follow the regular expression of dotenv. `\s` includes line breaks there too, so a value
// in quotes may start on the line after the `=`.
const SPACE = /\s*/y;
const NAME = /(export\s+)?([\w.-]+)(?:\s*=|:\s)/y;
const REST_OF_LINE = /.*/y;
const UNQUOTED = /[^#\n]*/y;
/** What may follow a closing quote: nothing, or a comment. */
// eslint-disable-next-line sonarjs/duplicates-in-character-class -- false positive: \S and the line breaks don't overlap
const AFTER_QUOTE = /[^\S\n\u2028\u2029]*(?:#.*)?$/my;

/** The start of `${NAME}`, also with an alternative such as `${NAME:-text}`. */
const REFERENCE = /(?<!\\)\$\{([A-Za-z_]\w*)(?=\}|:?[-+?])/g;

/** Matches a sticky expression at an index. */
function matchAt(pattern: RegExp, text: string, index: number): RegExpExecArray | null {
  pattern.lastIndex = index;
  return pattern.exec(text);
}

/** The index after a match. Only for expressions that always match. */
function skip(pattern: RegExp, text: string, index: number): number {
  return index + (matchAt(pattern, text, index)?.[0].length ?? 0);
}

const isQuote = (char: string | undefined): char is EnvQuote =>
  char === "'" || char === '"' || char === "`";

/**
 * Finds the closing quote of a value and the end of its line. Nothing but a comment may follow it.
 * A quote after a backslash closes the value only when no other one does.
 */
function findClosingQuote(text: string, open: number, quote: EnvQuote) {
  let found: { close: number; end: number } | null = null;
  for (
    let close = text.indexOf(quote, open + 1);
    close !== -1;
    close = text.indexOf(quote, close + 1)
  ) {
    const rest = matchAt(AFTER_QUOTE, text, close + 1);
    if (rest) found = { close, end: close + 1 + rest[0].length };
    if (text[close - 1] !== "\\") break;
  }
  return found;
}

interface RawValue {
  value: string;
  quote: EnvQuote | null;
  end: number;
  problem?: Pick<ToolError, "code" | "message" | "hint">;
}

/** Reads the value that starts at an index, right after the `=`. */
function readValue(text: string, start: number): RawValue {
  const first = skip(SPACE, text, start);
  const char = text[first];
  if (isQuote(char)) {
    const closing = findClosingQuote(text, first, char);
    if (closing) {
      const value = text.slice(first + 1, closing.close);
      return { value: unescape(value, char), quote: char, end: closing.end };
    }
  }

  const stop = skip(UNQUOTED, text, start);
  const raw = text.slice(start, stop);
  const trimmed = raw.trim();
  const opening = trimmed[0];
  const result: RawValue = {
    // Quotes around the whole value are removed, even when there are more inside.
    value: unescape(trimmed.replace(/^(['"`])([\s\S]*)\1$/gm, "$2"), opening),
    quote: null,
    end: skip(REST_OF_LINE, text, stop),
  };
  if (isQuote(opening)) {
    result.problem = {
      code: "open-quote",
      message: "The quotes around this value don't close at its end.",
      hint: "Add the closing quote, with nothing but a comment after it.",
    };
  } else if (text[stop] === "#" && !/\s$/.test(raw)) {
    result.problem = {
      code: "cut-by-comment",
      message: "The value ends before the “#”: the rest is a comment.",
      hint: "Put quotes around the value if the “#” belongs to it.",
    };
  }
  return result;
}

function unescape(value: string, quote: string | undefined): string {
  return quote === '"' ? value.replaceAll("\\n", "\n").replaceAll("\\r", "\r") : value;
}

/** Names in `${NAME}`. Single quotes mean that the text is used as it is. */
function findReferences(value: string, quote: EnvQuote | null): string[] {
  if (quote === "'") return [];
  return [...new Set(Array.from(value.matchAll(REFERENCE), (match) => match[1] ?? ""))];
}

/**
 * Reads a `.env` file the way dotenv does. That never fails, except for very large files: dotenv
 * ignores lines that it can't read, and here they are warnings. Messages never contain values.
 */
export function parseEnv(input: string): Result<EnvFile> {
  if (input.length > MAX_ENV_LENGTH) {
    return err({
      code: "too-large",
      message: `The file is longer than ${MAX_ENV_LENGTH.toLocaleString("en")} characters.`,
      hint: "Use a .env file only.",
    });
  }
  const text = input.replace(/\r\n?/g, "\n");
  const entries: EnvEntry[] = [];
  const warnings: ToolError[] = [];
  const linesByName = new Map<string, number[]>();

  let line = 1;
  let lineStart = 0;
  let index = skip(SPACE, text, 0);
  while (index < text.length) {
    const match = matchAt(NAME, text, index);
    const name = match?.[2];
    const start = index + (match?.[1]?.length ?? 0);
    for (
      let lineBreak = text.indexOf("\n", lineStart);
      lineBreak !== -1 && lineBreak < start;
      lineBreak = text.indexOf("\n", lineStart)
    ) {
      line++;
      lineStart = lineBreak + 1;
    }
    const at = { line, column: start - lineStart + 1 };

    if (!match || name === undefined) {
      if (text[index] !== "#") {
        warnings.push({
          code: "ignored-line",
          message: "This line doesn't set a variable, so it is ignored.",
          hint: "Write it as NAME=value, or put # in front of a comment.",
          severity: "warning",
          ...at,
        });
      }
      index = skip(SPACE, text, skip(REST_OF_LINE, text, index));
      continue;
    }

    const valueStart = index + match[0].length;
    const { value, quote, end, problem } = readValue(text, valueStart);
    entries.push({
      name,
      value,
      quote,
      exported: match[1] !== undefined,
      references: findReferences(value, quote),
      ...at,
      start: valueStart,
      end,
    });
    if (problem) warnings.push({ ...problem, severity: "warning", ...at });

    const lines = linesByName.get(name);
    if (lines) {
      warnings.push({
        code: "duplicate",
        message: `“${name}” is already set on line ${lines.at(-1)}.`,
        hint: "The last one counts. Remove the others.",
        severity: "warning",
        ...at,
      });
      lines.push(line);
    } else {
      linesByName.set(name, [line]);
    }
    index = skip(SPACE, text, end);
  }

  const duplicates = [...linesByName]
    .filter(([, lines]) => lines.length > 1)
    .map(([name, lines]) => ({ name, lines }));
  return ok({ entries, duplicates }, warnings);
}
