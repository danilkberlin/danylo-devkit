import { describe, expect, it } from "vitest";

import { SAMPLES } from "../test/samples";
import { SQL_DIALECTS, type SqlDialect } from "./dialects";
import { formatSql } from "./format";
import { type MinifyOptions, minifySql } from "./minify";

function minified(text: string, options?: MinifyOptions): string {
  const result = minifySql(text, options);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe("minifySql", () => {
  it.each(SQL_DIALECTS)("keeps what %s SQL means", (dialect) => {
    const short = minified(SAMPLES[dialect], { dialect });
    expect(short.length).toBeLessThanOrEqual(SAMPLES[dialect].length);
    expect(formatSql(short, { dialect })).toEqual(formatSql(SAMPLES[dialect], { dialect }));
    expect(minified(short, { dialect })).toBe(short);
  });

  it.each<[string, string, MinifyOptions?]>([
    ["select a ,\n  b\nfrom ( select 1 ) ;\n\nselect 2", "select a,b from (select 1);select 2"],
    ["select '  a  ', \"  b  \"", "select '  a  ',\"  b  \""],
    // Signs must not become a comment, and brackets after a name can mean a call.
    ["a - -1, count (a)", "a - -1,count (a)"],
    // Only with a line break is this one string.
    ["select 'a'\n  'b'", "select 'a'\n'b'"],
    ["select 1 -- one\n, 2", "select 1 -- one\n,2"],
    ["select /* a */ 1", "select /* a */ 1"],
    ["select 1\ngo\nselect 2", "select 1\ngo\nselect 2", { dialect: "transactsql" }],
    ["select 1\n/\nselect 2", "select 1\n/\nselect 2", { dialect: "plsql" }],
    ["\\c db\nselect 1", "\\c db\nselect 1"],
  ])("minifies %j", (sql, expected, options) => {
    expect(minified(sql, options)).toBe(expected);
  });

  it.each<[string, string, SqlDialect]>([
    ["select 1 -- one\n, 2 /* two */", "select 1,2", "postgresql"],
    ["select/**/1-/* x */-1", "select 1- -1", "postgresql"],
    ["select '-- a', '/* b */'", "select '-- a','/* b */'", "postgresql"],
    ["select 1--1 # x", "select 1--1", "mysql"],
    ["select /*+ a */ 1 /*!40000 + 1 */", "select /*+ a */ 1 /*!40000 + 1 */", "mysql"],
    ["select --+ full(a)\n1", "select --+ full(a)\n1", "plsql"],
    ["select 'a' -- x\n 'b'", "select 'a'\n'b'", "postgresql"],
    ["select a // x", "select a", "snowflake"],
    ["-- nothing else", "", "postgresql"],
  ])("strips comments from %j", (sql, expected, dialect) => {
    expect(minified(sql, { dialect, stripComments: true })).toBe(expected);
  });

  it("reports what is not closed", () => {
    expect(minifySql("select 'x")).toMatchObject({ ok: false, error: { line: 1, column: 8 } });
    expect(minifySql("")).toMatchObject({ ok: false, error: { code: "empty-input" } });
  });
});
