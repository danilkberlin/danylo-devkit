import { readFileSync } from "node:fs";

/** Plans in the shape that each version of PostgreSQL returns, for tests. */
export const FIXTURES = [
  "pg14-nested-loop",
  "pg15-parallel-sort",
  "pg16-cte-subplans",
  "pg16-estimates",
  "pg16-nested-loop-many",
  "pg17-hash-aggregate",
  "pg17-hash-join-batches",
  "pg17-update-trigger",
] as const;

export type Fixture = (typeof FIXTURES)[number];

export const fixture = (name: Fixture): string =>
  readFileSync(new URL(`fixtures/${name}.json`, import.meta.url), "utf8");
