import { format } from "sql-formatter";

import { ok, type Result } from "@devkit/core";

import { dialectName, DIALECTS, type SqlDialect } from "./dialects";
import { checkSize, SqlError, toErr } from "./errors";
import { type Token, tokenize } from "./tokens";

/** Spaces per level, or a tab. */
export type SqlIndent = 2 | 4 | "tab";
export type KeywordCase = "preserve" | "upper" | "lower";

/** In characters. */
const PART_LENGTH = 20_000;

export interface FormatOptions {
  dialect?: SqlDialect;
  indent?: SqlIndent;
  /** Also applies to data types. Names of functions, tables and columns stay as they are. */
  keywordCase?: KeywordCase;
  /** Empty lines between two statements. */
  linesBetweenQueries?: number;
}

export function formatSql(
  text: string,
  {
    dialect = "postgresql",
    indent = 2,
    keywordCase = "preserve",
    linesBetweenQueries = 1,
  }: FormatOptions = {},
): Result<string> {
  const problem = checkSize(text);
  if (problem) return problem;
  let part: Part = { text, start: 0, tokens: [], isCommand: false };
  try {
    // First, because the formatter takes a comment that isn't closed for operators.
    const tokens = tokenize(text, DIALECTS[dialect].rules);
    const between = "\n".repeat(linesBetweenQueries + 1);
    let output = "";
    let last: Part | undefined;
    for (part of split(text, tokens)) {
      const formatted = part.isCommand
        ? part.text.trimEnd()
        : format(part.text, {
            language: dialect,
            tabWidth: indent === "tab" ? 1 : indent,
            useTabs: indent === "tab",
            keywordCase,
            dataTypeCase: keywordCase,
            linesBetweenQueries,
          });
      // A command belongs to the lines before it.
      if (last) output += part.isCommand ? "\n" : between;
      output += formatted;
      last = part;
    }
    return ok(output);
  } catch (error) {
    return toErr(text, error instanceof SqlError ? error : explain(error, part, dialect));
  }
}

/** Some statements of the SQL. */
interface Part {
  text: string;
  /** Offset in the whole SQL. */
  start: number;
  tokens: Token[];
  /** A line for the client instead of SQL, such as `GO`. */
  isCommand: boolean;
}

/**
 * Splits SQL at commands, which the formatter doesn't know, and after semicolons: it needs so
 * much memory that it can't read long scripts in one go.
 */
function* split(text: string, tokens: Token[]): Generator<Part> {
  let first = 0;
  const part = (end: number, isCommand = false): Part => {
    const start = tokens[first]?.start ?? text.length;
    const inPart = tokens.slice(first, end);
    first = end;
    const stop = tokens[end]?.start ?? text.length;
    return { text: text.slice(start, stop), start, tokens: inPart, isCommand };
  };

  // These comments can turn the formatter off for several statements.
  if (!text.includes("sql-formatter-disable")) {
    for (const [index, { type, text: value, start }] of tokens.entries()) {
      if (type === "command") {
        const before = part(index);
        if (before.text.trim() !== "") yield before;
        yield part(index + 1, true);
      } else if (value === ";" && start - (tokens[first]?.start ?? 0) >= PART_LENGTH) {
        yield part(index + 1);
      }
    }
  }
  const rest = part(tokens.length);
  if (rest.text.trim() !== "") yield rest;
}

/** Finds out what an exception of the formatter says about the SQL. */
function explain(error: unknown, { text, start, tokens }: Part, dialect: SqlDialect): SqlError {
  if (error instanceof RangeError) {
    return new SqlError(
      "too-deep",
      start,
      "The SQL has too many nested brackets.",
      "Format a smaller part of it.",
    );
  }
  if (!(error instanceof Error) || !error.message.startsWith("Parse error")) throw error;

  const bracket = unmatchedBracket(tokens);
  if (bracket) return bracket;

  const position = / at line (\d+) column (\d+)/.exec(error.message);
  const offset = position ? offsetOf(text, Number(position[1]), Number(position[2])) : 0;
  const found = /^\S{1,20}/.exec(text.slice(offset))?.[0];
  if (!position || found === undefined) {
    return new SqlError(
      "incomplete",
      start + (position ? text.trimEnd().length : 0),
      position ? "The SQL ends too early." : "The SQL could not be read.",
      "Check that you copied all of it.",
    );
  }
  return new SqlError(
    "unexpected-text",
    start + offset,
    `Unexpected “${found}”.`,
    `Check the text before it, and that the SQL is for ${dialectName(dialect)}.`,
  );
}

/** The formatter counts only `\n` as a line break. */
function offsetOf(text: string, line: number, column: number): number {
  let start = 0;
  for (let i = 1; i < line; i++) start = text.indexOf("\n", start) + 1;
  return start + column - 1;
}

function unmatchedBracket(tokens: readonly Token[]): SqlError | null {
  const open: number[] = [];
  for (const { type, text, start } of tokens) {
    if (type !== "symbol") continue;
    if (text === "(") open.push(start);
    if (text === ")" && open.pop() === undefined) {
      return new SqlError(
        "unopened-bracket",
        start,
        "“)” closes a bracket that was not opened.",
        "Remove it, or add the missing opening bracket.",
      );
    }
  }
  const unclosed = open.at(-1);
  if (unclosed === undefined) return null;
  return new SqlError(
    "unclosed-bracket",
    unclosed,
    "The bracket is not closed.",
    "Add the missing closing bracket.",
  );
}
