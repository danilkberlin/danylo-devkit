# @devkit/tools-sql

Logic of the SQL tools. Pure TypeScript, no DOM; every function returns a `Result` from `@devkit/core`.

```ts
formatSql("select a from t", { dialect: "mysql", indent: 4, keywordCase: "upper" });
minifySql(text, { dialect: "postgresql", stripComments: true });
SQL_DIALECTS.map(dialectName); // PostgreSQL, MySQL, SQLite, …
parseExplain(json); // the tree of nodes of a PostgreSQL plan
```

## Formatting

- [`sql-formatter`](https://github.com/sql-formatter-org/sql-formatter) does the formatting, for 20 dialects. It is only imported here, so a tool that doesn't use this package doesn't load it.
- `keywordCase` also applies to data types. The names of functions, tables and columns stay as they are.
- `linesBetweenQueries` is the number of empty lines between two statements.
- Lines for the client stay on lines of their own: `GO` for SQL Server, `/` for Oracle and `\…` for `psql`.
- Errors have a stable `code` and a position, e.g. `unclosed-bracket`, `unclosed-quote`, `unclosed-comment`, `unexpected-text`, `incomplete`. Only what the formatter can't read is an error: it doesn't check whether the database would accept the SQL.
- `DELIMITER` of the MySQL client is an error, because the formatter would break what follows.
- Strings that are joined by a line break (`'a'` and `'b'` on two lines) end up on one line, which PostgreSQL doesn't accept.

## Minifying

- Removes line breaks and spaces that aren't needed. Strings, quoted names and comments are copied from the input.
- `stripComments` keeps the comments that the database reads: hints (`/*+ … */`, `--+ …`) and code for MySQL (`/*! … */`).
- Line comments keep their line break.

## Plans of PostgreSQL

`parseExplain` reads the output of `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` into a tree of `PlanNode`s, in the order of the text:

- Without ANALYZE, `actual` is null and a note (`estimates-only`) says so. Without BUFFERS or with TIMING OFF, notes say what is missing (`no-buffers`, `no-timing`).
- Times and rows in `actual` are averages per loop, as PostgreSQL reports them. Multiply by `loops` for the total.
- `kind` tells the plan of a CTE (`cte`), an InitPlan and a SubPlan from ordinary inputs (`node`). `neverExecuted` marks nodes that ANALYZE measured with 0 loops.
- I/O times are read from PostgreSQL 14 to 16 (`I/O Read Time`) and from 17 (`Shared I/O Read Time` and `Local …`). Temporary files have their own `tempIo`, since PostgreSQL 15.
- `label` is the name that the text format shows, such as `Hash Left Join` or `Index Scan using … on …`. `raw` keeps every value of the JSON.
- Accepts the output as psql prints it (with `QUERY PLAN` and the `+` at line ends) and as clients export it (rows with a `QUERY PLAN` column), and also only the `Plan` object.
- Errors: `empty-input` (info), `text-format`, `not-json`, `invalid-json` (with a position), `not-explain`, `too-large`, `too-deep`. Of several plans, only the first is read (`several-plans`).
- The plans in `src/explain/fixtures` follow the output of PostgreSQL 14 to 17, each with the keys that its version adds.

## Limits

Inputs are limited to 1 MB (`MAX_LENGTH`). On a developer machine, formatting takes about 0.7 s for 100 KB and 6 to 8 s for 1 MB, so use a worker. Minifying takes about 0.2 s for 1 MB.
