import { describe, expect, it } from "vitest";

import { fixture, FIXTURES } from "./fixtures";
import type { ExplainPlan } from "./model";
import { nodeLabel, parseExplain } from "./parse";

function parse(text: string): ExplainPlan {
  const result = parseExplain(text);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
const codes = (text: string) => {
  const result = parseExplain(text);
  return result.ok ? result.warnings.map((warning) => warning.code) : [result.error.code];
};
const node = (fields: Record<string, unknown>) => JSON.stringify([{ Plan: fields }]);

describe("parseExplain", () => {
  it.each(FIXTURES)("reads %s with every node in the order of the text", (name) => {
    const plan = parse(fixture(name));
    expect(plan.nodes.map((n) => n.id)).toEqual(plan.nodes.map((_, i) => i));
    expect(plan.nodes[0]).toBe(plan.root);
    const count = (n: ExplainPlan["root"]): number =>
      1 + n.children.reduce((total, child) => total + count(child), 0);
    expect(count(plan.root)).toBe(plan.nodes.length);
    for (const n of plan.nodes) {
      for (const child of n.children) expect(child.depth).toBe(n.depth + 1);
    }
  });

  it("reads loops, times, rows and buffers of PostgreSQL 14", () => {
    const plan = parse(fixture("pg14-nested-loop"));
    expect(plan.analyzed).toBe(true);
    expect(plan.buffers).toBe(true);
    expect(plan.planningTime).toBe(0.318);
    expect(plan.executionTime).toBe(13.102);
    expect(plan.nodes.map((n) => n.label)).toEqual([
      "Nested Loop",
      "Index Scan using orders_created_at_idx on orders o",
      "Memoize",
      "Index Scan using customers_pkey on customers c",
    ]);
    const customers = plan.nodes[3];
    expect(customers?.actual).toEqual({
      startupTime: 0.016,
      totalTime: 0.016,
      rows: 1,
      loops: 512,
    });
    expect(customers?.relation).toEqual({ schema: null, name: "customers", alias: "c" });
    expect(customers?.conditions).toEqual([{ name: "Index Cond", value: "(id = o.customer_id)" }]);
    expect(plan.root.buffers?.shared).toEqual({ hit: 2104, read: 37, dirtied: 0, written: 0 });
    expect(plan.root.io).toEqual({ read: 1.204, write: 0 });
    expect(plan.root.tempIo).toBeNull();
    expect(plan.nodes[2]?.conditions).toEqual([{ name: "Cache Key", value: "o.customer_id" }]);
  });

  it("reads parallel workers, sorts on disk and the time of JIT of PostgreSQL 15", () => {
    const plan = parse(fixture("pg15-parallel-sort"));
    expect(plan.root.workers).toEqual({ planned: 2, launched: 2 });
    const [, sort, scan] = plan.nodes;
    expect(sort?.raw["Sort Space Type"]).toBe("Disk");
    expect(sort?.conditions).toEqual([{ name: "Sort Key", value: "events.created_at DESC" }]);
    expect(sort?.buffers?.temp).toEqual({ read: 8761, written: 8790 });
    expect(sort?.tempIo).toEqual({ read: 18.211, write: 42.95 });
    expect(scan?.label).toBe("Parallel Seq Scan on events");
    expect(scan?.actual?.loops).toBe(3);
    expect(plan.jitTime).toBe(9.563);
  });

  it("tells CTEs, InitPlans and SubPlans from ordinary nodes", () => {
    const plan = parse(fixture("pg16-cte-subplans"));
    expect(plan.root.label).toBe("CTE Scan on recent r");
    expect(plan.root.cte).toBe("recent");
    expect(plan.root.children.map((n) => [n.kind, n.subplanName])).toEqual([
      ["cte", "CTE recent"],
      ["init-plan", "InitPlan 2 (returns $1)"],
      ["sub-plan", "SubPlan 3"],
      ["sub-plan", "SubPlan 4"],
    ]);
    expect(plan.nodes.filter((n) => n.kind === "node")).toHaveLength(4);
    expect(plan.settings).toEqual({ work_mem: "8MB", random_page_cost: "1.1" });
  });

  it("marks nodes that never ran", () => {
    const plan = parse(fixture("pg16-cte-subplans"));
    expect(plan.nodes.filter((n) => n.neverExecuted).map((n) => n.subplanName)).toEqual([
      "SubPlan 4",
    ]);
  });

  it("notes that a plan without ANALYZE has estimates only", () => {
    const result = parseExplain(fixture("pg16-estimates"));
    if (!result.ok) throw new Error(result.error.message);
    const plan = result.value;
    expect(plan.analyzed).toBe(false);
    expect(plan.executionTime).toBeNull();
    expect(plan.nodes.every((n) => n.actual === null && !n.neverExecuted)).toBe(true);
    expect(plan.root.label).toBe("Hash Left Join");
    expect(plan.nodes[1]?.label).toBe("Seq Scan on public.users u");
    expect(plan.root.cost).toEqual({ startup: 30.85, total: 1402.18 });
    expect(result.warnings).toEqual([
      expect.objectContaining({ code: "estimates-only", severity: "info" }),
    ]);
  });

  it("notes a measured plan without buffers", () => {
    expect(codes(fixture("pg16-cte-subplans"))).toEqual(["no-buffers"]);
    expect(codes(fixture("pg14-nested-loop"))).toEqual([]);
  });

  it("notes a measured plan without times", () => {
    const text = node({
      "Node Type": "Result",
      "Actual Rows": 1,
      "Actual Loops": 1,
      "Shared Hit Blocks": 0,
    });
    expect(parse(text).root.actual).toEqual({
      startupTime: null,
      totalTime: null,
      rows: 1,
      loops: 1,
    });
    expect(codes(text)).toEqual(["no-timing"]);
  });

  it("reads the I/O times of PostgreSQL 17, split by kind", () => {
    const plan = parse(fixture("pg17-hash-aggregate"));
    expect(plan.root.label).toBe("HashAggregate");
    expect(plan.root.io).toEqual({ read: 210.877, write: 0 });
    expect(plan.root.tempIo).toEqual({ read: 21.402, write: 77.913 });
    expect(plan.root.raw["Disk Usage"]).toBe(102400);
    expect(plan.jitTime).toBe(5.7);
  });

  it("reads triggers and modifying statements", () => {
    const plan = parse(fixture("pg17-update-trigger"));
    expect(plan.root.label).toBe("Update on accounts");
    expect(plan.triggers).toEqual([
      { name: "RI_ConstraintTrigger_c_16502", relation: "accounts", time: 0.191, calls: 1 },
      { name: "accounts_audit", relation: "accounts", time: 1.472, calls: 1 },
    ]);
  });

  it("reads the output as psql prints it", () => {
    const json = fixture("pg14-nested-loop");
    const width = Math.max(...json.split("\n").map((line) => line.length)) + 2;
    const psql = [
      "QUERY PLAN".padStart(width / 2 + 5),
      "-".repeat(width),
      ...json
        .split("\n")
        .map((line, i, lines) => ` ${line.padEnd(width - 1)}${i < lines.length - 1 ? "+" : ""}`),
      "(1 row)",
      "",
    ].join("\n");
    expect(parse(psql)).toEqual(parse(json));
  });

  it("reads plans that clients export as rows with a QUERY PLAN column", () => {
    const json = fixture("pg16-estimates");
    expect(parse(JSON.stringify([{ "QUERY PLAN": JSON.parse(json) as unknown }]))).toEqual(
      parse(json),
    );
    expect(parse(JSON.stringify([{ "QUERY PLAN": json }]))).toEqual(parse(json));
  });

  it("reads a plan without the array and the statement around it", () => {
    const statement = (JSON.parse(fixture("pg16-estimates")) as [{ Plan: unknown }])[0];
    expect(parse(JSON.stringify(statement)).nodes).toHaveLength(4);
    expect(parse(JSON.stringify(statement.Plan)).nodes).toHaveLength(4);
  });

  it("reads only the first of several plans", () => {
    const one = JSON.parse(fixture("pg16-estimates")) as unknown[];
    const text = JSON.stringify([...one, ...one]);
    expect(codes(text)).toEqual(["several-plans", "estimates-only"]);
  });

  it("asks for a plan when there is no text", () => {
    const result = parseExplain("  \n");
    expect(!result.ok && result.error).toMatchObject({ code: "empty-input", severity: "info" });
  });

  it("explains that the text format can't be read", () => {
    const text = "Seq Scan on users  (cost=0.00..18.70 rows=870 width=36)\n  Filter: (id > 1)";
    expect(codes(text)).toEqual(["text-format"]);
    expect(codes("hello")).toEqual(["not-json"]);
  });

  it("names where the JSON breaks", () => {
    const result = parseExplain(
      '[\n  {\n    "Plan": {\n      "Node Type": "Result",\n    }\n  }\n]',
    );
    expect(!result.ok && result.error).toMatchObject({ code: "invalid-json", line: 5, column: 5 });
  });

  it("refuses JSON that is no plan", () => {
    expect(codes('{"name": "users"}')).toEqual(["not-explain"]);
    expect(codes("[]")).toEqual(["not-explain"]);
    expect(codes('[{"QUERY PLAN": "not json"}]')).toEqual(["not-explain"]);
  });

  it("refuses plans that are too large or nested too deep", () => {
    expect(codes(`[${" ".repeat(1024 * 1024)}]`)).toEqual(["too-large"]);
    let plan: Record<string, unknown> = { "Node Type": "Result" };
    for (let i = 0; i < 600; i++) plan = { "Node Type": "Limit", Plans: [plan] };
    expect(codes(JSON.stringify(plan))).toEqual(["too-deep"]);
  });

  it("warns about nodes without a type, and skips children that are no object", () => {
    const text = node({ "Node Type": "Append", Plans: [{ "Total Cost": 1 }, 42, null] });
    const plan = parse(text);
    expect(plan.nodes.map((n) => n.nodeType)).toEqual(["Append", "Unknown"]);
    expect(codes(text)).toEqual(["no-node-type", "estimates-only"]);
  });

  it("ignores values of the wrong type", () => {
    const plan = parse(
      node({ "Node Type": "Result", "Plan Rows": "12", "Total Cost": 3, Filter: 7 }),
    );
    expect(plan.root.planRows).toBeNull();
    expect(plan.root.cost).toBeNull();
    expect(plan.root.conditions).toEqual([]);
  });
});

describe("nodeLabel", () => {
  it.each([
    [
      { "Node Type": "Aggregate", Strategy: "Sorted", "Partial Mode": "Finalize" },
      "Finalize GroupAggregate",
    ],
    [
      { "Node Type": "Aggregate", Strategy: "Plain", "Partial Mode": "Partial" },
      "Partial Aggregate",
    ],
    [{ "Node Type": "Nested Loop", "Join Type": "Anti" }, "Nested Loop Anti Join"],
    [{ "Node Type": "Merge Join", "Join Type": "Full" }, "Merge Full Join"],
    [{ "Node Type": "Hash Join", "Join Type": "Inner" }, "Hash Join"],
    [{ "Node Type": "SetOp", Strategy: "Hashed", Command: "Except" }, "HashSetOp Except"],
    [
      {
        "Node Type": "Index Only Scan",
        "Scan Direction": "Backward",
        "Index Name": "i",
        "Relation Name": "t",
        Alias: "t",
      },
      "Index Only Scan Backward using i on t",
    ],
    [
      { "Node Type": "Function Scan", "Function Name": "generate_series", Alias: "g" },
      "Function Scan on generate_series g",
    ],
    [{ "Node Type": "Subquery Scan", Alias: "sub" }, "Subquery Scan on sub"],
    [
      { "Node Type": "Bitmap Index Scan", "Index Name": "users_email_idx" },
      "Bitmap Index Scan using users_email_idx",
    ],
  ])("names %j as %s", (fields, label) => {
    expect(nodeLabel(fields)).toBe(label);
  });
});
