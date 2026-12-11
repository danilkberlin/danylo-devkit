import { JsonSyntaxError, notAValue, wordAt } from "./errors";

const TAB = 0x09;
const LINE_FEED = 0x0a;
const CARRIAGE_RETURN = 0x0d;
const SPACE = 0x20;
const QUOTE = 0x22;
const MINUS = 0x2d;
const ZERO = 0x30;
const NINE = 0x39;
const BACKSLASH = 0x5c;

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
// What may be meant as a number, to report all of it.
const NUMBER_LIKE = /[+-]?(?:0[xXoObB][\da-fA-F]+|[\d.][\d.eE_+-]*)/y;
const HEX4 = /[\da-fA-F]{4}/y;
const LITERALS = ["true", "false", "null"] as const;

/**
 * Reads tokens as slices of the input. Numbers and strings are never converted, so
 * large numbers and escape sequences come out exactly as they went in.
 */
export class Scanner {
  offset: number;

  constructor(readonly text: string) {
    // A byte order mark is not part of the JSON text.
    this.offset = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  }

  get atEnd(): boolean {
    return this.offset >= this.text.length;
  }

  /** Skips whitespace and returns the next character, or `""` at the end. */
  peek(): string {
    for (;;) {
      const code = this.text.charCodeAt(this.offset);
      if (code !== SPACE && code !== LINE_FEED && code !== CARRIAGE_RETURN && code !== TAB) break;
      this.offset++;
    }
    return this.text.charAt(this.offset);
  }

  /** Reads a string, with its quotes. The scanner must be at the opening quote. */
  string(): string {
    const { text } = this;
    const start = this.offset;
    let i = start + 1;
    for (;;) {
      const code = text.charCodeAt(i);
      if (code === QUOTE) break;
      if (code === BACKSLASH) {
        i += this.escape(i);
      } else if (code >= SPACE) {
        i++;
      } else {
        // A control character, or NaN at the end of the input.
        throw this.brokenString(start, i);
      }
    }
    this.offset = i + 1;
    return text.slice(start, this.offset);
  }

  /** Reads a number, `true`, `false` or `null`. */
  scalar(): string {
    const { text, offset } = this;
    const code = text.charCodeAt(offset);
    if (code === MINUS || (code >= ZERO && code <= NINE) || /[+.]/.test(text.charAt(offset))) {
      return this.number();
    }
    const literal = LITERALS.find((word) => text.startsWith(word, offset));
    if (!literal || wordAt(text, offset) !== literal) throw notAValue(text, offset);
    this.offset += literal.length;
    return literal;
  }

  private number(): string {
    const { text, offset } = this;
    NUMBER.lastIndex = offset;
    const number = NUMBER.exec(text)?.[0];
    NUMBER_LIKE.lastIndex = offset;
    const meant = NUMBER_LIKE.exec(text)?.[0];
    if (number !== undefined && number === meant) {
      this.offset += number.length;
      return number;
    }
    // `-Infinity`, or a lone sign.
    if (meant === undefined) throw notAValue(text, offset);
    throw new JsonSyntaxError(
      "invalid-number",
      offset,
      // Bounded: a number can be as long as the input.
      `“${meant.length > 40 ? `${meant.slice(0, 40)}…` : meant}” is not a valid JSON number.`,
      numberHint(meant),
    );
  }

  /** Length of the escape sequence at `offset`. */
  private escape(offset: number): number {
    const next = this.text.charAt(offset + 1);
    if (next === "u") {
      HEX4.lastIndex = offset + 2;
      if (HEX4.test(this.text)) return 6;
      throw new JsonSyntaxError(
        "invalid-escape",
        offset,
        "\\u must be followed by four hexadecimal digits.",
        "For example \\u00e9 for é.",
      );
    }
    if (next !== "" && '"\\/bfnrt'.includes(next)) return 2;
    if (next === "" || next === "\n" || next === "\r") {
      throw new JsonSyntaxError(
        "unterminated-string",
        offset,
        "The string ends with a backslash.",
        'Add the closing ". Strings can’t continue on the next line.',
      );
    }
    throw new JsonSyntaxError(
      "invalid-escape",
      offset,
      `\\${next} is not a valid escape sequence.`,
      "For a literal backslash, as in Windows paths or regular expressions, write \\\\.",
    );
  }

  private brokenString(start: number, offset: number): JsonSyntaxError {
    const char = this.text.charAt(offset);
    if (char === "" || char === "\n" || char === "\r") {
      return new JsonSyntaxError(
        "unterminated-string",
        start,
        "The string has no closing quote.",
        char === "" ? 'Add the closing ".' : 'Add the closing ", or write line breaks as \\n.',
      );
    }
    const code = char.charCodeAt(0).toString(16).padStart(4, "0");
    return new JsonSyntaxError(
      "control-character",
      offset,
      char === "\t" ? "Strings can’t contain a tab." : "Strings can’t contain control characters.",
      `Write it as ${char === "\t" ? "\\t" : `\\u${code}`}.`,
    );
  }
}

function numberHint(number: string): string {
  if (number.startsWith("+")) return "Remove the plus sign.";
  if (/^-?0[xXoObB]/.test(number)) return "Write the number in decimal, or as a string.";
  if (/^-?0\d/.test(number)) return "Remove the leading zeros, or use a string to keep them.";
  if (/^-?\./.test(number)) return "Add a zero before the decimal point.";
  if (number.includes("_")) return "Remove the underscores.";
  if (/\.(?!\d)/.test(number)) return "Add a digit after the decimal point, or remove it.";
  if (/[eE][+-]?$/.test(number)) return "Add the digits of the exponent.";
  return "Use a string for dates, versions and other values that only look like numbers.";
}
