import { expect, it } from "vitest";

import { formatSql, SQL_DIALECTS } from "@devkit/tools-sql";

import { SAMPLE } from "./sample";

it.each(SQL_DIALECTS)("the sample works in %s", (dialect) => {
  expect(formatSql(SAMPLE, { dialect })).toMatchObject({ ok: true });
});
