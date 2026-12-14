/** How a dialect writes strings, names and comments, as far as it differs from the standard. */
export interface DialectRules {
  /** Quotes in which a backslash escapes the next character. */
  backslash?: `'` | `"` | `'"`;
  /** Letters before a string in which a backslash is an ordinary character. */
  rawPrefixes?: readonly string[];
  /** `E'…'` strings with backslash escapes. */
  escapeStrings?: boolean;
  /** `'''…'''` and `"""…"""`. */
  tripleQuotes?: boolean;
  /** `$$…$$` and `$tag$…$tag$`. */
  dollarQuotes?: boolean;
  /** `q'[…]'`. */
  alternativeQuotes?: boolean;
  /** `` `name` `` */
  backticks?: boolean;
  /** `[name]` */
  brackets?: boolean;
  /** What starts a comment to the end of the line, besides `--`. */
  lineComment?: "#" | "//";
  /** `--` starts a comment only before whitespace, so `1--1` is a calculation. */
  spaceAfterDashes?: boolean;
  nestedComments?: boolean;
  /** A whole line that is a command for the client and has to stay on a line of its own. */
  command?: RegExp;
  /** The client command `DELIMITER` changes what ends a statement. */
  delimiter?: boolean;
}

interface Dialect {
  name: string;
  rules: DialectRules;
}

const MYSQL: DialectRules = {
  backslash: `'"`,
  rawPrefixes: ["b", "x"],
  backticks: true,
  lineComment: "#",
  spaceAfterDashes: true,
  delimiter: true,
};

/** The most common ones first. The ids are those of `sql-formatter`. */
export const DIALECTS = {
  postgresql: {
    name: "PostgreSQL",
    rules: {
      escapeStrings: true,
      dollarQuotes: true,
      nestedComments: true,
      command: /\\.*/y,
    },
  },
  mysql: { name: "MySQL", rules: MYSQL },
  sqlite: { name: "SQLite", rules: { backticks: true, brackets: true } },
  mariadb: { name: "MariaDB", rules: MYSQL },
  transactsql: {
    name: "SQL Server (T-SQL)",
    rules: {
      brackets: true,
      nestedComments: true,
      command: /GO(?:[ \t]+\d+)?[ \t]*(?=[\r\n]|$)/iy,
    },
  },
  plsql: {
    name: "Oracle (PL/SQL)",
    rules: { alternativeQuotes: true, command: /\/[ \t]*(?=[\r\n]|$)/y },
  },
  bigquery: {
    name: "BigQuery",
    rules: {
      backslash: `'"`,
      rawPrefixes: ["r", "rb", "br"],
      tripleQuotes: true,
      backticks: true,
      lineComment: "#",
    },
  },
  clickhouse: {
    name: "ClickHouse",
    rules: { backslash: `'"`, dollarQuotes: true, backticks: true, lineComment: "#" },
  },
  db2: { name: "Db2", rules: {} },
  db2i: { name: "Db2 for i", rules: { nestedComments: true } },
  duckdb: {
    name: "DuckDB",
    rules: { escapeStrings: true, dollarQuotes: true, nestedComments: true },
  },
  hive: { name: "Hive", rules: { backslash: `'"`, backticks: true } },
  n1ql: {
    name: "N1QL (Couchbase)",
    rules: { backslash: `'"`, backticks: true, lineComment: "#" },
  },
  redshift: { name: "Redshift", rules: {} },
  singlestoredb: { name: "SingleStoreDB", rules: MYSQL },
  snowflake: {
    name: "Snowflake",
    rules: { backslash: "'", dollarQuotes: true, lineComment: "//" },
  },
  spark: {
    name: "Spark",
    rules: { backslash: `'"`, rawPrefixes: ["r", "x"], backticks: true },
  },
  sql: {
    name: "Standard SQL",
    rules: { backslash: "'", rawPrefixes: ["x"], backticks: true },
  },
  tidb: { name: "TiDB", rules: MYSQL },
  trino: { name: "Trino", rules: {} },
} as const satisfies Record<string, Dialect>;

export type SqlDialect = keyof typeof DIALECTS;

export const SQL_DIALECTS = Object.keys(DIALECTS) as SqlDialect[];

/** The name to show for a dialect. */
export const dialectName = (dialect: SqlDialect): string => DIALECTS[dialect].name;
