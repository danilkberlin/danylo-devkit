/** Blocks of 8 kB, as EXPLAIN (BUFFERS) counts them. */
export interface BlockCounts {
  hit: number;
  read: number;
  dirtied: number;
  written: number;
}

export interface Buffers {
  shared: BlockCounts;
  local: BlockCounts;
  temp: { read: number; written: number };
}

/** Milliseconds spent on reads and writes, with track_io_timing on. */
export interface IoTiming {
  read: number;
  write: number;
}

/** What EXPLAIN ANALYZE measured. Times and rows are averages per loop, as PostgreSQL reports them. */
export interface Actual {
  startupTime: number | null;
  totalTime: number | null;
  rows: number;
  loops: number;
}

/**
 * How a node relates to its parent: an ordinary input, or a plan that runs apart from it, such as
 * the plan of a CTE, an InitPlan that runs once or a SubPlan that runs for rows of its parent.
 */
export type NodeKind = "node" | "cte" | "init-plan" | "sub-plan";

export interface PlanNode {
  /** Position in the plan, counted from 0 in the order of the text. */
  id: number;
  depth: number;
  /** As PostgreSQL names it, such as “Seq Scan” or “Hash Join”. */
  nodeType: string;
  /** As the text format of EXPLAIN shows it, such as “Hash Left Join” or “Index Scan using … on …”. */
  label: string;
  kind: NodeKind;
  /** Such as “Outer”, “Inner”, “InitPlan” or “SubPlan”. */
  relationship: string | null;
  /** Such as “CTE recent”, “InitPlan 1 (returns $0)” or “SubPlan 2”. */
  subplanName: string | null;
  relation: { schema: string | null; name: string; alias: string | null } | null;
  index: string | null;
  /** The name of the CTE that a CTE Scan reads. */
  cte: string | null;
  joinType: string | null;
  cost: { startup: number; total: number } | null;
  planRows: number | null;
  planWidth: number | null;
  /** Null without ANALYZE. */
  actual: Actual | null;
  /** ANALYZE ran, but this node never did. */
  neverExecuted: boolean;
  /** Null without BUFFERS. */
  buffers: Buffers | null;
  /** Shared and local reads and writes; null without track_io_timing. */
  io: IoTiming | null;
  /** Reads and writes of temporary files, since PostgreSQL 15. */
  tempIo: IoTiming | null;
  workers: { planned: number; launched: number | null } | null;
  /** Conditions and keys, such as “Filter” or “Index Cond”, in the order of the JSON. */
  conditions: { name: string; value: string }[];
  /** Every value of the JSON, for details that the model has no field for. */
  raw: Readonly<Record<string, unknown>>;
  children: PlanNode[];
}

export interface Trigger {
  name: string;
  relation: string | null;
  time: number | null;
  calls: number | null;
}

export interface ExplainPlan {
  root: PlanNode;
  /** All nodes, in the order of the text. */
  nodes: PlanNode[];
  /** Whether ANALYZE measured the plan. */
  analyzed: boolean;
  /** Whether the plan has buffer counts. */
  buffers: boolean;
  planningTime: number | null;
  executionTime: number | null;
  triggers: Trigger[];
  /** Time to compile expressions just in time, in milliseconds. */
  jitTime: number | null;
  /** Settings that differ from the defaults, with EXPLAIN (SETTINGS). */
  settings: Readonly<Record<string, string>>;
}
