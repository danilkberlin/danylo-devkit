import { describe, expect, it } from "vitest";

import { analyzePlan, type FlagId, PLAN_GUIDANCE } from "./analyze";
import { type Fixture, fixture, FIXTURES } from "./fixtures";
import type { ExplainPlan } from "./model";
import { parseExplain } from "./parse";

function fromJson(text: string): ExplainPlan {
  const result = parseExplain(text);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
const plan = (name: Fixture) => fromJson(fixture(name));
const flags = (name: Fixture) => {
  const parsed = plan(name);
  return analyzePlan(parsed).flags.map((flag) => [flag.id, parsed.nodes[flag.nodeId]?.label]);
};
const node = (fields: Record<string, unknown>) => JSON.stringify({ Plan: fields });

describe("analyzePlan metrics", () => {
  it("splits the time into inclusive and exclusive over all loops", () => {
    const { metrics, totalTime, hottest } = analyzePlan(plan("pg14-nested-loop"));
    expect(totalTime).toBe(13.102);
    const times = metrics.map((m) => [m.inclusiveTime, m.exclusiveTime].map((t) => t?.toFixed(3)));
    expect(times).toEqual([
      ["12.874", "1.756"],
      ["1.902", "1.902"],
      ["9.216", "1.024"],
      ["8.192", "8.192"],
    ]);
    expect(hottest).toBe(3);
    expect(metrics[3]?.percent).toBeCloseTo((8.192 / 13.102) * 100, 5);
    expect(metrics[3]?.totalRows).toBe(512);
  });

  it("counts loops of parallel workers as time that passes at once", () => {
    const { metrics, hottest } = analyzePlan(plan("pg15-parallel-sort"));
    expect(metrics.map((m) => m.inclusiveTime)).toEqual([2410.077, 1712.884, 402.115]);
    expect(metrics[1]?.exclusiveTime).toBeCloseTo(1310.769, 3);
    expect(metrics[2]?.totalRows).toBe(999999);
    expect(hottest).toBe(1);
  });

  it("subtracts InitPlans and SubPlans from the node that runs them", () => {
    const { metrics } = analyzePlan(plan("pg16-cte-subplans"));
    expect(metrics[0]?.exclusiveTime).toBeCloseTo(41.396 - 6.712 - 0.289 - 0.066 * 500, 6);
    const never = metrics.at(-1);
    expect(never).toMatchObject({ inclusiveTime: 0, exclusiveTime: 0, estimate: null });
  });

  it("compares estimated and returned rows per loop", () => {
    const { metrics } = analyzePlan(plan("pg16-nested-loop-many"));
    expect(metrics.map((m) => m.estimate)).toEqual([
      { factor: 1211004 / 1500, direction: "under" },
      { factor: 30012 / 150, direction: "under" },
      { factor: 4, direction: "under" },
    ]);
    const parallel = analyzePlan(plan("pg15-parallel-sort")).metrics[1]?.estimate;
    expect(parallel).toEqual({ factor: 833333 / 333333, direction: "over" });
  });

  it("counts the buffers of each node without those of its children", () => {
    const { metrics } = analyzePlan(plan("pg14-nested-loop"));
    expect(metrics.map((m) => m.exclusiveBuffers?.shared)).toEqual([
      { hit: 0, read: 0, dirtied: 0, written: 0 },
      { hit: 515, read: 37, dirtied: 0, written: 0 },
      { hit: 0, read: 0, dirtied: 0, written: 0 },
      { hit: 1589, read: 0, dirtied: 0, written: 0 },
    ]);
  });

  it("has no times or estimates without ANALYZE", () => {
    const { metrics, totalTime, hottest, flags } = analyzePlan(plan("pg16-estimates"));
    expect(totalTime).toBeNull();
    expect(hottest).toBeNull();
    expect(
      metrics.every((m) => m.inclusiveTime === null && m.estimate === null && m.percent === null),
    ).toBe(true);
    expect(flags).toEqual([]);
  });

  it("uses the time of the root node without an execution time", () => {
    const parsed = fromJson(
      node({
        "Node Type": "Result",
        "Actual Total Time": 2,
        "Actual Rows": 1,
        "Actual Loops": 1,
        "Plan Rows": 1,
      }),
    );
    expect(analyzePlan(parsed)).toMatchObject({ totalTime: 2, hottest: 0 });
    expect(analyzePlan(parsed).metrics[0]).toMatchObject({
      percent: 100,
      estimate: { factor: 1, direction: "exact" },
    });
  });
});

describe("analyzePlan flags", () => {
  it.each<[Fixture, [FlagId, string][]]>([
    ["pg14-nested-loop", []],
    [
      "pg15-parallel-sort",
      [
        ["sort-spill", "Sort"],
        ["seq-scan-large", "Parallel Seq Scan on events"],
        ["high-reads", "Parallel Seq Scan on events"],
      ],
    ],
    ["pg16-cte-subplans", []],
    [
      "pg16-nested-loop-many",
      [
        ["misestimate", "Nested Loop"],
        ["nested-loop-loops", "Nested Loop"],
        ["misestimate", "Index Scan using products_category_id_idx on products p"],
      ],
    ],
    [
      "pg17-hash-aggregate",
      [
        ["hash-spill", "HashAggregate"],
        ["seq-scan-large", "Seq Scan on page_views"],
        ["high-reads", "Seq Scan on page_views"],
      ],
    ],
    [
      "pg17-hash-join-batches",
      [
        ["hash-spill", "Hash"],
        ["seq-scan-large", "Seq Scan on orders o"],
      ],
    ],
    ["pg17-update-trigger", []],
  ])("flags %s", (name, expected) => {
    expect(flags(name)).toEqual(expected);
  });

  it("covers every fixture", () => {
    expect(FIXTURES).toHaveLength(8);
  });

  it("describes a large sequential scan and how much its filter keeps", () => {
    const [scan] = analyzePlan(plan("pg15-parallel-sort")).flags.filter(
      (f) => f.id === "seq-scan-large",
    );
    expect(scan?.title).toBe("Sequential scan of 1,125,000 rows of “events”.");
    expect(scan?.detail).toContain("If the filter “(kind <> 'debug'::text)” keeps only a few rows");

    const selective = fromJson(
      node({
        "Node Type": "Seq Scan",
        "Relation Name": "logs",
        Filter: "(id = 5)",
        "Plan Rows": 1,
        "Actual Rows": 1,
        "Actual Loops": 1,
        "Rows Removed by Filter": 499999,
      }),
    );
    const [flag] = analyzePlan(selective).flags;
    expect(flag?.detail).toContain("The filter keeps 0.00 % of the rows");
  });

  it("flags large sequential scans by their estimate without ANALYZE", () => {
    const estimated = fromJson(
      node({ "Node Type": "Seq Scan", "Relation Name": "logs", "Plan Rows": 250000 }),
    );
    expect(analyzePlan(estimated).flags.map((f) => f.title)).toEqual([
      "Sequential scan of 250,000 rows of “logs”.",
    ]);
  });

  it("describes estimates that are off", () => {
    const flags = analyzePlan(plan("pg16-nested-loop-many")).flags.filter(
      (f) => f.id === "misestimate",
    );
    expect(flags.map((f) => f.title)).toEqual([
      "Underestimated 807×: 1,500 rows expected, 1,211,004 returned.",
      "Underestimated 200×: 150 rows expected, 30,012 returned.",
    ]);
    const over = fromJson(
      node({ "Node Type": "Seq Scan", "Plan Rows": 5000, "Actual Rows": 10, "Actual Loops": 3 }),
    );
    expect(analyzePlan(over).flags.map((f) => f.title)).toEqual([
      "Overestimated 500×: 5,000 rows expected, 10 returned per loop.",
    ]);
  });

  it("expects fewer rows than estimated under a Limit", () => {
    const sort = analyzePlan(plan("pg16-cte-subplans")).metrics[2]?.estimate;
    expect(sort).toEqual({ factor: 20, direction: "over" });
  });

  it("ignores wrong estimates of few rows", () => {
    const small = fromJson(
      node({ "Node Type": "Seq Scan", "Plan Rows": 1, "Actual Rows": 40, "Actual Loops": 1 }),
    );
    expect(analyzePlan(small).flags).toEqual([]);
  });

  it("describes sorts and hashes that spill to disk", () => {
    const titles = (name: Fixture, id: FlagId) =>
      analyzePlan(plan(name))
        .flags.filter((f) => f.id === id)
        .map((f) => f.title);
    expect(titles("pg15-parallel-sort", "sort-spill")).toEqual(["The sort wrote 22.8 MB to disk."]);
    expect(titles("pg17-hash-aggregate", "hash-spill")).toEqual([
      "The hash aggregate wrote 100 MB to disk in 81 batches.",
    ]);
    expect(titles("pg17-hash-join-batches", "hash-spill")).toEqual([
      "The hash table was split into 4 batches on disk, not one as planned.",
    ]);
  });

  it("describes nested loops and reads", () => {
    const loop = analyzePlan(plan("pg16-nested-loop-many")).flags.find(
      (f) => f.id === "nested-loop-loops",
    );
    expect(loop?.title).toBe("The nested loop ran its inner side 30,012 times.");
    expect(loop?.detail).toContain("“Index Scan using reviews_product_id_idx on reviews r”");
    const reads = analyzePlan(plan("pg17-hash-aggregate")).flags.find((f) => f.id === "high-reads");
    expect(reads?.title).toBe("Read 18,454 blocks (144.2 MB) that were not in the shared buffers.");
  });

  it("says that the flags are guidance", () => {
    expect(PLAN_GUIDANCE).toContain("not a complete optimization audit");
  });
});
