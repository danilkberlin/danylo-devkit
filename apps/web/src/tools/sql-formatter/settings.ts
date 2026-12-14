import { type KeywordCase, SQL_DIALECTS, type SqlDialect, type SqlIndent } from "@devkit/tools-sql";

import { createToolSettings } from "@/lib/tool-settings";

export interface Settings {
  dialect: SqlDialect;
  indent: SqlIndent;
  keywordCase: KeywordCase;
  /** For minifying. */
  stripComments: boolean;
}

export const INDENTS = [2, 4, "tab"] as const satisfies readonly SqlIndent[];
export const KEYWORD_CASES = [
  "preserve",
  "upper",
  "lower",
] as const satisfies readonly KeywordCase[];

export const settingsStore = createToolSettings<Settings>(
  "sql-formatter",
  { dialect: "postgresql", indent: 2, keywordCase: "preserve", stripComments: false },
  {
    dialect: (value) => SQL_DIALECTS.some((dialect) => dialect === value),
    indent: (value) => INDENTS.some((indent) => indent === value),
    keywordCase: (value) => KEYWORD_CASES.some((keywordCase) => keywordCase === value),
    stripComments: (value) => typeof value === "boolean",
  },
);
