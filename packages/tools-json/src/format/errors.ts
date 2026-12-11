/** Why the input isn't valid JSON, with the string offset where the problem starts. */
export class JsonSyntaxError extends Error {
  constructor(
    readonly code: string,
    readonly offset: number,
    message: string,
    readonly hint: string,
  ) {
    super(message);
  }
}

const quote = (text: string) => `“${text}”`;

/** Words that other languages use where JSON has its own, or has nothing. */
const FOREIGN_WORDS: Readonly<Record<string, string>> = {
  True: "true",
  TRUE: "true",
  False: "false",
  FALSE: "false",
  None: "null",
  NULL: "null",
  Null: "null",
  nil: "null",
};

const NOT_FINITE = /^[+-]?(?:NaN|Infinity)$/;
const SMART_QUOTES = "“”„‟«»‘’";

/** Text from `offset` to the next delimiter, for messages. */
export function wordAt(text: string, offset: number): string {
  // A bounded slice: the rest of the input may be megabytes long.
  const word = /^[^\s,:[\]{}"'`/]+/.exec(text.slice(offset, offset + 100))?.[0];
  return word ?? String.fromCodePoint(text.codePointAt(offset) ?? 0xfffd);
}

/** Problems that can appear in front of any token. */
function invalidCharacter(text: string, offset: number): JsonSyntaxError | undefined {
  const char = text[offset] ?? "";
  const pair = text.slice(offset, offset + 2);

  if (pair === "//" || pair === "/*" || char === "#") {
    return new JsonSyntaxError(
      "comment",
      offset,
      "Comments are not allowed in JSON.",
      "Remove the comment.",
    );
  }
  if (char === "'" || char === "`") {
    return new JsonSyntaxError(
      "single-quotes",
      offset,
      `Strings need double quotes, not ${char}.`,
      `Replace the ${char} around the text with ".`,
    );
  }
  if (SMART_QUOTES.includes(char)) {
    return new JsonSyntaxError(
      "smart-quotes",
      offset,
      `Strings need straight double quotes, not ${char}.`,
      'Replace the curly quotes with ". Word processors and chat apps often insert them.',
    );
  }
  if (/[\s\u200b\u2060\ufeff]/.test(char)) {
    const code = char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0");
    return new JsonSyntaxError(
      "invalid-whitespace",
      offset,
      `Unexpected invisible character U+${code}.`,
      "Replace it with a normal space. It often comes from copying out of a web page.",
    );
  }
  return undefined;
}

/** Something other than a value where a value must be. */
export function notAValue(text: string, offset: number): JsonSyntaxError {
  const common = invalidCharacter(text, offset);
  if (common) return common;

  const word = wordAt(text, offset);
  if (NOT_FINITE.test(word)) {
    return new JsonSyntaxError(
      "not-finite",
      offset,
      `${quote(word)} is not a valid JSON number.`,
      'Use null, or a string such as "NaN".',
    );
  }
  if (word === "undefined") {
    return new JsonSyntaxError(
      "undefined",
      offset,
      "JSON has no “undefined”.",
      "Use null, or remove the property.",
    );
  }
  const replacement = Object.hasOwn(FOREIGN_WORDS, word) ? FOREIGN_WORDS[word] : undefined;
  if (replacement) {
    return new JsonSyntaxError(
      "wrong-literal",
      offset,
      `${quote(word)} is not a JSON value.`,
      `Write ${replacement} in lower case.`,
    );
  }
  if (/^[\p{L}_$]/u.test(word)) {
    return new JsonSyntaxError(
      "unquoted-string",
      offset,
      `${quote(word)} is not a JSON value.`,
      `Put text in double quotes: "${word}".`,
    );
  }
  return new JsonSyntaxError(
    "unexpected-character",
    offset,
    `Unexpected ${quote(word)}; expected a value.`,
    "A value is an object, an array, a string, a number, true, false or null.",
  );
}

/** Something other than a quoted key where a key must be. */
export function notAKey(text: string, offset: number): JsonSyntaxError {
  const common = invalidCharacter(text, offset);
  if (common) return common;

  const word = wordAt(text, offset);
  if (/^[\p{L}\p{N}_$-]/u.test(word)) {
    return new JsonSyntaxError(
      "unquoted-key",
      offset,
      `The key ${quote(word)} needs double quotes.`,
      `Write "${word}".`,
    );
  }
  return new JsonSyntaxError(
    "expected-key",
    offset,
    `Unexpected ${quote(word)}; expected a key.`,
    'Objects contain "key": value pairs.',
  );
}

/** Something other than a comma or the closing bracket after a value. */
export function notASeparator(text: string, offset: number, close: "}" | "]"): JsonSyntaxError {
  const common = invalidCharacter(text, offset);
  // A quote after a value starts the next item; the missing comma comes first.
  if (common && !common.code.endsWith("-quotes")) return common;

  const char = text[offset] ?? "";
  if (char === "}" || char === "]") {
    return new JsonSyntaxError(
      "mismatched-bracket",
      offset,
      `${quote(char)} closes something that was not opened here.`,
      `Close the ${close === "}" ? "object" : "array"} with ${close} first.`,
    );
  }
  if (char === ";") {
    return new JsonSyntaxError(
      "missing-comma",
      offset,
      "Items are separated by commas, not semicolons.",
      "Replace the ; with a comma.",
    );
  }
  return new JsonSyntaxError(
    "missing-comma",
    offset,
    `Missing comma before ${quote(wordAt(text, offset))}.`,
    "Add a comma after the previous value.",
  );
}
