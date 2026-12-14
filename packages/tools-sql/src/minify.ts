import { ok, type Result } from "@devkit/core";

import { DIALECTS, type SqlDialect } from "./dialects";
import { checkSize, SqlError, toErr } from "./errors";
import { type Token, tokenize } from "./tokens";

export interface MinifyOptions {
  dialect?: SqlDialect;
  /** Leaves out comments, except for those that the database reads, such as hints. */
  stripComments?: boolean;
}

// Hints, `/*+ … */` and `--+ …`, and code for MySQL only, `/*! … */`.
const READ_BY_DATABASE = /^(?:\/\*\+|--\+|\/\*M?!)/;

/** Puts SQL on as few lines as possible. Everything but whitespace and comments is kept. */
export function minifySql(
  text: string,
  { dialect = "postgresql", stripComments = false }: MinifyOptions = {},
): Result<string> {
  const problem = checkSize(text);
  if (problem) return problem;
  let tokens: Token[];
  try {
    tokens = tokenize(text, DIALECTS[dialect].rules);
  } catch (error) {
    if (!(error instanceof SqlError)) throw error;
    return toErr(text, error);
  }

  const parts: string[] = [];
  let last: Token | undefined;
  // What is left out since the last token.
  let gap = "";
  for (const token of tokens) {
    const isComment = token.type === "line-comment" || token.type === "block-comment";
    if (
      token.type === "space" ||
      (isComment && stripComments && !READ_BY_DATABASE.test(token.text))
    ) {
      gap += token.type === "space" ? token.text : " ";
      continue;
    }
    if (last) parts.push(separator(last, token, gap));
    parts.push(token.text.trimEnd());
    last = token;
    gap = "";
  }
  return ok(parts.join(""));
}

/** The whitespace that two tokens need between them. */
function separator(left: Token, right: Token, gap: string): string {
  if (left.type === "line-comment" || left.type === "command" || right.type === "command")
    return "\n";
  if (gap === "") return "";
  // In standard SQL, strings are joined only if there is a line break between them.
  if (left.type === "quoted" && right.text.startsWith("'") && /[\r\n]/.test(gap)) return "\n";
  // Before an opening bracket the space stays: in MySQL, `count (` and `count(` differ.
  if (left.type === "symbol" && "(,;".includes(left.text)) return "";
  if (right.type === "symbol" && "),;".includes(right.text)) return "";
  return " ";
}
