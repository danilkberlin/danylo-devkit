import { err, ok, positionAt, type Result, type ToolError } from "@devkit/core";

import { JsonSyntaxError, notAKey, notASeparator, notAValue } from "./errors";
import { Scanner } from "./scanner";

/** Spaces per level, or a tab. */
export type Indent = 2 | 4 | "tab";

export interface MinifyOptions {
  /** Sorts the keys of all objects, by UTF-16 code units. */
  sortKeys?: boolean;
  /** Called now and then with the part of the input that is read, from 0 to 1. */
  onProgress?: (done: number) => void;
}

export interface FormatOptions extends MinifyOptions {
  indent?: Indent;
}

/** Nesting limit. Keeps recursion safe and the indentation of the output bounded. */
export const MAX_DEPTH = 1000;

/** Longest input, in characters. Beyond it, browsers run out of memory. */
export const MAX_LENGTH = 50 * 1024 * 1024;

const MAX_WARNINGS = 20;

/** Characters between two progress reports. */
const PROGRESS_STEP = 100_000;

/** Pretty-prints JSON. Numbers and strings are kept character by character. */
export function formatJson(
  text: string,
  { indent = 2, sortKeys = false, onProgress }: FormatOptions = {},
): Result<string> {
  return run(text, indent === "tab" ? "\t" : " ".repeat(indent), sortKeys, onProgress);
}

/** Removes all whitespace between tokens. Numbers and strings are kept as they are. */
export function minifyJson(
  text: string,
  { sortKeys = false, onProgress }: MinifyOptions = {},
): Result<string> {
  return run(text, "", sortKeys, onProgress);
}

function run(
  text: string,
  indent: string,
  sortKeys: boolean,
  onProgress: MinifyOptions["onProgress"],
): Result<string> {
  if (text.length > MAX_LENGTH) {
    return err({
      code: "too-large",
      message: `The JSON is larger than ${MAX_LENGTH / 1024 / 1024} MB.`,
      hint: "Use a part of it, or a command line tool such as jq.",
    });
  }
  try {
    return new Printer(text, indent, sortKeys, onProgress).print();
  } catch (error) {
    if (!(error instanceof JsonSyntaxError)) throw error;
    const { code, message, hint, offset } = error;
    return err({ code, message, hint, ...positionAt(text, offset) });
  }
}

/** An object's property: its key and the range of output parts it produced. */
interface Entry {
  key: string;
  start: number;
  end: number;
}

/** Recursive descent parser that writes the output while it reads. */
class Printer {
  private readonly scanner: Scanner;
  /** Output pieces, joined at the end. */
  private readonly parts: string[] = [];
  private readonly duplicates: { key: string; offset: number }[] = [];
  /** Line break and indentation for each depth; empty when minifying. */
  private readonly breaks: string[] = [];
  private nextReport = PROGRESS_STEP;

  constructor(
    private readonly text: string,
    private readonly indent: string,
    private readonly sortKeys: boolean,
    private readonly onProgress: MinifyOptions["onProgress"],
  ) {
    this.scanner = new Scanner(text);
  }

  print(): Result<string> {
    const { scanner, text } = this;
    if (scanner.peek() === "") {
      throw new JsonSyntaxError(
        "empty-input",
        scanner.offset,
        "There is no JSON to read.",
        "Paste or type some JSON first.",
      );
    }
    this.value(0);
    if (scanner.peek() !== "") throw this.extraContent();

    const warnings = this.duplicates.map(({ key, offset }): ToolError => ({
      code: "duplicate-key",
      message: `Duplicate key ${key}.`,
      hint: "Both are kept here, but most parsers only use the last one.",
      severity: "warning",
      ...positionAt(text, offset),
    }));
    return ok(this.parts.join(""), warnings);
  }

  private value(depth: number): void {
    const { scanner } = this;
    if (this.onProgress && scanner.offset >= this.nextReport) {
      this.nextReport = scanner.offset + PROGRESS_STEP;
      this.onProgress(scanner.offset / this.text.length);
    }
    switch (scanner.peek()) {
      case "{":
        this.object(depth);
        return;
      case "[":
        this.array(depth);
        return;
      case '"':
        this.parts.push(scanner.string());
        return;
      case "":
        throw this.unexpectedEnd("a value");
      case ",":
      case "}":
      case "]":
      case ":":
        throw this.missingValue();
      default:
        this.parts.push(scanner.scalar());
    }
  }

  private array(depth: number): void {
    const { scanner, parts } = this;
    const start = this.open(depth);
    if (scanner.peek() === "]") {
      scanner.offset++;
      parts.push("[]");
      return;
    }
    parts.push("[");
    for (;;) {
      parts.push(this.lineBreak(depth + 1));
      this.value(depth + 1);
      if (!this.separator("]", start)) break;
      parts.push(",");
    }
    parts.push(this.lineBreak(depth), "]");
  }

  private object(depth: number): void {
    const { scanner, parts } = this;
    const start = this.open(depth);
    if (scanner.peek() === "}") {
      scanner.offset++;
      parts.push("{}");
      return;
    }
    parts.push("{");
    const first = parts.length;
    const colon = this.indent === "" ? ":" : ": ";
    const seen = new Set<string>();
    const entries: Entry[] = [];
    for (;;) {
      const entryStart = parts.length;
      parts.push(this.lineBreak(depth + 1));
      const key = this.key(seen);
      parts.push(colon);
      this.value(depth + 1);
      if (this.sortKeys) entries.push({ key, start: entryStart, end: parts.length });
      if (!this.separator("}", start)) break;
      parts.push(",");
    }
    if (this.sortKeys) this.sort(entries, first);
    parts.push(this.lineBreak(depth), "}");
  }

  /** Reads `"key":`, writes the key and returns its decoded text. */
  private key(seen: Set<string>): string {
    const { scanner, text } = this;
    const char = scanner.peek();
    if (char === "") throw this.unexpectedEnd("a key");
    if (char === ",") throw this.extraComma();
    if (char !== '"') throw notAKey(text, scanner.offset);

    const { offset } = scanner;
    const raw = scanner.string();
    this.parts.push(raw);
    // `"a"` and `"\u0061"` are the same key.
    const key = raw.includes("\\") ? (JSON.parse(raw) as string) : raw.slice(1, -1);
    if (seen.has(key) && this.duplicates.length < MAX_WARNINGS) {
      this.duplicates.push({ key: raw, offset });
    }
    seen.add(key);

    const next = scanner.peek();
    if (next === "") throw this.unexpectedEnd("a colon");
    if (next !== ":") {
      throw new JsonSyntaxError(
        "missing-colon",
        scanner.offset,
        `Missing colon after the key ${raw}.`,
        next === "=" ? "Replace the = with a colon." : "Write a colon between key and value.",
      );
    }
    scanner.offset++;
    return key;
  }

  /** Consumes a comma (true) or the closing bracket (false) after an item. */
  private separator(close: "}" | "]", openedAt: number): boolean {
    const { scanner, text } = this;
    const char = scanner.peek();
    if (char === close) {
      scanner.offset++;
      return false;
    }
    if (char === "") throw this.unclosed(close, openedAt);
    if (char !== ",") throw notASeparator(text, scanner.offset, close);

    const comma = scanner.offset;
    scanner.offset++;
    const next = scanner.peek();
    if (next === "}" || next === "]") {
      throw new JsonSyntaxError(
        "trailing-comma",
        comma,
        "Trailing comma after the last item.",
        `Remove the comma before ${next}.`,
      );
    }
    if (next === "") throw this.unclosed(close, openedAt);
    return true;
  }

  /** Puts an object's properties, already in `parts`, into key order. */
  private sort(entries: readonly Entry[], first: number): void {
    const sorted = entries.toSorted((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    if (sorted.every((entry, index) => entry === entries[index])) return;

    const old = this.parts.slice(first);
    let target = first;
    for (const [index, { start, end }] of sorted.entries()) {
      if (index > 0) this.parts[target++] = ",";
      for (let i = start; i < end; i++) this.parts[target++] = old[i - first] ?? "";
    }
  }

  /** Consumes an opening bracket and returns its offset. */
  private open(depth: number): number {
    const { offset } = this.scanner;
    if (depth >= MAX_DEPTH) {
      throw new JsonSyntaxError(
        "too-deep",
        offset,
        `The JSON is nested more than ${MAX_DEPTH} levels deep.`,
        "Format a smaller part of it.",
      );
    }
    this.scanner.offset++;
    return offset;
  }

  private lineBreak(depth: number): string {
    if (this.indent === "") return "";
    // eslint-disable-next-line sonarjs/no-nested-assignment -- caches the line break and returns it
    return (this.breaks[depth] ??= `\n${this.indent.repeat(depth)}`);
  }

  private missingValue(): JsonSyntaxError {
    const { scanner, text } = this;
    if (text[scanner.offset] === ",") return this.extraComma();
    return new JsonSyntaxError(
      "missing-value",
      scanner.offset,
      `Missing value before “${text.charAt(scanner.offset)}”.`,
      "Add a value, or null if there is none.",
    );
  }

  private extraComma(): JsonSyntaxError {
    return new JsonSyntaxError(
      "extra-comma",
      this.scanner.offset,
      "Unexpected comma; there is nothing before it.",
      "Remove the comma, or add the missing item.",
    );
  }

  private unexpectedEnd(expected: string): JsonSyntaxError {
    return new JsonSyntaxError(
      "unexpected-end",
      this.scanner.offset,
      `The JSON ends where ${expected} should be.`,
      "Check that you copied all of it.",
    );
  }

  private unclosed(close: "}" | "]", openedAt: number): JsonSyntaxError {
    const { line, column } = positionAt(this.text, openedAt);
    const kind = close === "}" ? "object" : "array";
    return new JsonSyntaxError(
      "unclosed-bracket",
      this.scanner.offset,
      `The ${kind} from line ${line}, column ${column} is not closed.`,
      `Add the missing ${close}, or check that you copied all of the JSON.`,
    );
  }

  private extraContent(): JsonSyntaxError {
    const { scanner, text } = this;
    const char = text.charAt(scanner.offset);
    if (char === "}" || char === "]") {
      return new JsonSyntaxError(
        "mismatched-bracket",
        scanner.offset,
        `“${char}” closes something that was not opened.`,
        "Remove it, or add the missing opening bracket.",
      );
    }
    const problem = notAValueOrNull(text, scanner.offset);
    if (problem?.code === "comment" || problem?.code === "invalid-whitespace") return problem;
    return new JsonSyntaxError(
      "extra-content",
      scanner.offset,
      "There is more text after the end of the JSON.",
      "Remove it. Several values need an array around them: [ … , … ].",
    );
  }
}

/** The problem with the text at `offset`, unless a valid value could start there. */
function notAValueOrNull(text: string, offset: number): JsonSyntaxError | null {
  return /[[{"\d-]/.test(text.charAt(offset)) ? null : notAValue(text, offset);
}
