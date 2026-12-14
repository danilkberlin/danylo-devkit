import { format } from "sql-formatter";
import { describe, expect, it } from "vitest";

import { SAMPLES } from "../test/samples";
import { SQL_DIALECTS, type SqlDialect } from "./dialects";
import { MAX_LENGTH } from "./errors";
import { type FormatOptions, formatSql } from "./format";

function formatted(text: string, options?: FormatOptions): string {
  const result = formatSql(text, options);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const problem = (text: string, dialect?: SqlDialect) => formatSql(text, { dialect });

describe("formatSql", () => {
  it.each(SQL_DIALECTS)("formats %s", (dialect) => {
    expect(formatted(SAMPLES[dialect], { dialect, keywordCase: "upper" })).toMatchSnapshot();
  });

  it("indents by spaces or tabs", () => {
    expect(formatted("select a")).toBe("select\n  a");
    expect(formatted("select a", { indent: 4 })).toBe("select\n    a");
    expect(formatted("select a", { indent: "tab" })).toBe("select\n\ta");
  });

  it("changes the case of keywords and types only", () => {
    const sql = "Create table T (Id Int default Now())";
    expect(formatted(sql, { keywordCase: "upper" })).toBe("CREATE TABLE T (Id INT DEFAULT Now())");
    expect(formatted(sql, { keywordCase: "lower" })).toBe("create table T (Id int default Now())");
    expect(formatted(sql)).toBe(sql);
  });

  it("puts empty lines between statements", () => {
    expect(formatted("commit; commit;", { linesBetweenQueries: 0 })).toBe("commit;\ncommit;");
    expect(formatted("commit; commit;", { linesBetweenQueries: 2 })).toBe("commit;\n\n\ncommit;");
  });

  it.each<[SqlDialect, string, string]>([
    ["plsql", "select 1\n/\nselect 2\n/\n", "select\n  1\n/\n\nselect\n  2\n/"],
    ["transactsql", "go\nselect 1\nGO 5 \n", "go\n\nselect\n  1\nGO 5"],
    ["postgresql", "\\c db\n\\set x 1\nselect 1", "\\c db\n\\set x 1\n\nselect\n  1"],
  ])("keeps the commands of %s in lines of their own", (dialect, sql, expected) => {
    expect(formatted(sql, { dialect })).toBe(expected);
  });

  it.each([0, 1, 2])("formats long scripts as if in one go, %i lines apart", (lines) => {
    const sql = "select a, ';' from t; -- note\n/* more */ update t set a = 1 ;\n\n".repeat(700);
    expect(sql.length).toBeGreaterThan(40_000);
    const whole = format(sql, { language: "postgresql", linesBetweenQueries: lines });
    expect(formatted(sql, { linesBetweenQueries: lines })).toBe(whole);
  });

  it("leaves parts alone in which formatting is turned off", () => {
    const off = `/* sql-formatter-disable */\n${"select   1;\n".repeat(2000)}/* sql-formatter-enable */`;
    expect(formatted(`${off} select 1`)).toBe(`${off}\nselect\n  1`);
  });

  it.each<[string, SqlDialect, object]>([
    ["select (1 + (2)", "postgresql", { code: "unclosed-bracket", line: 1, column: 8 }],
    ["select 1\n) from t", "postgresql", { code: "unopened-bracket", line: 2, column: 1 }],
    ["select 1,\r\n 'x", "postgresql", { code: "unclosed-quote", line: 2, column: 2 }],
    ["select 1 /* x", "postgresql", { code: "unclosed-comment", line: 1, column: 10 }],
    ["select\n {a} from t", "mysql", { code: "unexpected-text", line: 2, column: 2 }],
    ["select case when a ", "postgresql", { code: "incomplete", line: 1, column: 19 }],
    ["delimiter //\nselect 1//", "mysql", { code: "delimiter-command", line: 1, column: 1 }],
    [" \n", "postgresql", { code: "empty-input", line: 1, column: 1 }],
  ])("explains what is wrong with %j", (sql, dialect, error) => {
    expect(problem(sql, dialect)).toMatchObject({ ok: false, error });
  });

  it("names the text and the dialect that don't fit", () => {
    expect(problem("select {{ x }}", "mysql")).toMatchObject({
      error: { message: "Unexpected “{{”.", hint: expect.stringContaining("MySQL") as string },
    });
  });

  it("finds problems far into a long script", () => {
    const before = "select 1;\n".repeat(5000);
    expect(problem(`${before}select )`)).toMatchObject({ error: { line: 5001, column: 8 } });
    expect(problem(`${before}select {a}`, "mysql")).toMatchObject({
      error: { code: "unexpected-text", line: 5001, column: 8 },
    });
  });

  it("limits the size and the depth", () => {
    expect(problem("x".repeat(MAX_LENGTH + 1))).toMatchObject({ error: { code: "too-large" } });
    const deep = `${"(".repeat(5000)}1${")".repeat(5000)}`;
    expect(problem(deep)).toMatchObject({ error: { code: "too-deep" } });
  });
});
