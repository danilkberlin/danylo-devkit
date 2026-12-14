import { describe, expect, it } from "vitest";

import { SAMPLES } from "../test/samples";
import { DIALECTS, SQL_DIALECTS, type SqlDialect } from "./dialects";
import { tokenize } from "./tokens";

const quoted = (text: string, dialect: SqlDialect) =>
  tokenize(text, DIALECTS[dialect].rules)
    .filter(({ type }) => type === "quoted")
    .map((token) => token.text);

describe("tokenize", () => {
  it.each(SQL_DIALECTS)("keeps every character of %s", (dialect) => {
    const tokens = tokenize(SAMPLES[dialect], DIALECTS[dialect].rules);
    expect(tokens.map(({ text }) => text).join("")).toBe(SAMPLES[dialect]);
  });

  it.each<[SqlDialect, string, string[]]>([
    ["postgresql", "'a''b' '\\' e'\\''", ["'a'", "'b'", "'\\'", "e'\\''"]],
    ["postgresql", "$$ ' $$ $a$ $$ $a$ $1", ["$$ ' $$", "$a$ $$ $a$"]],
    ["mysql", "'\\\\' '\\'' \"\\\"\" x'00'", ["'\\\\'", "'\\''", '"\\""', "x'00'"]],
    ["sqlite", "[a 'b] `c\"`", ["[a 'b]", '`c"`']],
    ["postgresql", "a[1] `", []],
    ["plsql", "q'[it's]' nq'!a'b!'", ["q'[it's]'", "nq'!a'b!'"]],
    ["bigquery", "'''a'b\\'''' r'\\' \"\"", ["'''a'b\\''''", "r'\\'", '""']],
  ])("reads the quotes of %s in %s", (dialect, text, expected) => {
    expect(quoted(text, dialect)).toEqual(expected);
  });

  it.each<[SqlDialect, string, string]>([
    ["postgresql", "select 'abc", "The text after ' is not closed."],
    ["postgresql", "select $x$ abc $$", "The text after $x$ is not closed."],
    ["mysql", "select 'abc\\'", "The text after ' is not closed."],
    ["postgresql", "/* /* */", "The comment is not closed."],
  ])("reports in %s that %j is not closed", (dialect, text, message) => {
    expect(() => tokenize(text, DIALECTS[dialect].rules)).toThrow(message);
  });
});
