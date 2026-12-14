# @devkit/tools-sql

Logic of the SQL tools. Pure TypeScript, no DOM; every function returns a `Result` from `@devkit/core`.

```ts
formatSql("select a from t", { dialect: "mysql", indent: 4, keywordCase: "upper" });
minifySql(text, { dialect: "postgresql", stripComments: true });
SQL_DIALECTS.map(dialectName); // PostgreSQL, MySQL, SQLite, …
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

## Limits

Inputs are limited to 1 MB (`MAX_LENGTH`). On a developer machine, formatting takes about 0.7 s for 100 KB and 6 to 8 s for 1 MB, so use a worker. Minifying takes about 0.2 s for 1 MB.
