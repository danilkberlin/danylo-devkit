import type { DialectRules } from "./dialects";
import { SqlError } from "./errors";

/**
 * - `quoted`: a string or a quoted name.
 * - `line-comment`: ends with the line, without the line break.
 * - `command`: a line for the client, such as `GO`.
 */
export type TokenType =
  "space" | "word" | "symbol" | "quoted" | "line-comment" | "block-comment" | "command";

export interface Token {
  type: TokenType;
  text: string;
  start: number;
}

const SPACE = /\s+/y;
const WORD = /[\p{L}\p{M}\p{N}_$]+/uy;
const LINE = /[^\r\n]*/y;
const DOLLAR_TAG = /\$(?:[\p{L}_][\p{L}\p{N}_]*)?\$/uy;
const ALTERNATIVE_QUOTE = /n?q'(?=\S)/iy;
const PAIRS: Partial<Record<string, string>> = { "(": ")", "[": "]", "{": "}", "<": ">" };

/**
 * Splits SQL into tokens that together are the whole text. It knows only what must not be
 * changed, such as strings and comments, not the grammar. Throws a `SqlError` if one of these
 * isn't closed.
 */
export function tokenize(text: string, rules: DialectRules): Token[] {
  return new Tokenizer(text, rules).run();
}

class Tokenizer {
  private offset = 0;
  private readonly prefixes: RegExp | null;

  constructor(
    private readonly text: string,
    private readonly rules: DialectRules,
  ) {
    const raw = rules.rawPrefixes;
    this.prefixes = raw ? new RegExp(`(?:${raw.join("|")})(?=['"])`, "iy") : null;
  }

  run(): Token[] {
    const tokens: Token[] = [];
    let lineStart = true;
    while (this.offset < this.text.length) {
      const start = this.offset;
      const type = this.next(lineStart);
      const text = this.text.slice(start, this.offset);
      tokens.push({ type, text, start });
      lineStart = type === "space" && (lineStart || /[\r\n]/.test(text));
    }
    return tokens;
  }

  /** Moves behind the next token. */
  private next(lineStart: boolean): TokenType {
    const { text, rules, offset } = this;
    if (this.skip(SPACE)) return "space";
    if (lineStart && rules.command && this.skip(rules.command)) return "command";
    if (lineStart && rules.delimiter && this.skip(/delimiter(?=\s)/iy)) {
      throw new SqlError(
        "delimiter-command",
        offset,
        "DELIMITER is a command of the MySQL client, not SQL.",
        "Remove the DELIMITER lines, and end the statements with a semicolon.",
      );
    }
    if (this.startsLineComment()) {
      this.skip(LINE);
      return "line-comment";
    }
    if (text.startsWith("/*", offset)) {
      this.blockComment();
      return "block-comment";
    }
    if (this.quoted()) return "quoted";
    if (this.skip(WORD)) return "word";
    this.offset++;
    return "symbol";
  }

  private skip(pattern: RegExp): boolean {
    pattern.lastIndex = this.offset;
    const match = pattern.exec(this.text);
    if (!match) return false;
    this.offset += match[0].length;
    return true;
  }

  private startsLineComment(): boolean {
    const { text, rules, offset } = this;
    if (rules.lineComment && text.startsWith(rules.lineComment, offset)) return true;
    if (!text.startsWith("--", offset)) return false;
    return !rules.spaceAfterDashes || /^\s?$/.test(text.charAt(offset + 2));
  }

  private blockComment(): void {
    const start = this.offset;
    const edges = this.rules.nestedComments ? /\/\*|\*\//g : /\*\//g;
    edges.lastIndex = start + 2;
    for (let depth = 1; depth > 0;) {
      const edge = edges.exec(this.text);
      if (!edge) {
        throw new SqlError(
          "unclosed-comment",
          start,
          "The comment is not closed.",
          "Add the missing */.",
        );
      }
      depth += edge[0] === "*/" ? -1 : 1;
    }
    this.offset = edges.lastIndex;
  }

  private quoted(): boolean {
    const { text, rules, offset } = this;
    if (rules.dollarQuotes && this.skip(DOLLAR_TAG)) {
      this.until(text.slice(offset, this.offset), offset);
      return true;
    }
    if (rules.alternativeQuotes && this.skip(ALTERNATIVE_QUOTE)) {
      const open = text.charAt(this.offset++);
      this.until(`${PAIRS[open] ?? open}'`, offset);
      return true;
    }

    let backslash: string = rules.backslash ?? "";
    if (this.prefixes && this.skip(this.prefixes)) backslash = "";
    else if (rules.escapeStrings && this.skip(/e(?=')/iy)) backslash = "'";

    const quote = text.charAt(this.offset);
    if (quote === "[" && rules.brackets) {
      this.offset++;
      this.until("]", offset);
      return true;
    }
    if (quote !== "'" && quote !== '"' && !(quote === "`" && rules.backticks)) return false;

    const triple = quote.repeat(3);
    const isTriple = rules.tripleQuotes && quote !== "`" && text.startsWith(triple, this.offset);
    const close = isTriple ? triple : quote;
    this.offset += close.length;
    // A doubled quote inside is read as the end of one token and the start of the next one.
    this.until(close, offset, backslash.includes(quote));
    return true;
  }

  /** Moves behind the closing quote. */
  private until(close: string, start: number, backslash = false): void {
    const { text } = this;
    let end = text.indexOf(close, this.offset);
    if (backslash) {
      let escape = text.indexOf("\\", this.offset);
      while (escape !== -1 && escape < end) {
        if (end < escape + 2) end = text.indexOf(close, escape + 2);
        escape = text.indexOf("\\", escape + 2);
      }
    }
    if (end === -1) {
      const opening = text.slice(start, this.offset);
      throw new SqlError(
        "unclosed-quote",
        start,
        `The text after ${opening} is not closed.`,
        `Add the missing ${close}, or check the dialect: each one has its own quotes.`,
      );
    }
    this.offset = end + close.length;
  }
}
