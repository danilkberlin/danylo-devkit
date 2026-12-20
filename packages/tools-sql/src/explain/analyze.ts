import type { Buffers, ExplainPlan, PlanNode } from "./model";

/** Shown next to the flags: they point at what to look at and are not a full review of the query. */
export const PLAN_GUIDANCE =
  "These hints are guidance from common patterns, not a complete optimization audit. Check them against your data, your indexes and the rest of your workload.";

/** A sequential scan that reads this many rows or more is worth a look. */
export const LARGE_SCAN_ROWS = 100_000;
/** Estimates that are off by more than this factor. */
export const MISESTIMATE_FACTOR = 10;
/** Below this many rows, a wrong estimate rarely changes the plan. */
const MISESTIMATE_MIN_ROWS = 100;
/** The inner side of a nested loop that runs this often. */
export const MANY_LOOPS = 1_000;
/** Blocks of 8 kB read from outside the shared buffers by one node: 10,000 are about 78 MB. */
export const HIGH_READ_BLOCKS = 10_000;

export type FlagId =
  | "seq-scan-large"
  | "misestimate"
  | "sort-spill"
  | "hash-spill"
  | "nested-loop-loops"
  | "high-reads";

export interface PlanFlag {
  id: FlagId;
  nodeId: number;
  title: string;
  detail: string;
}

export interface RowEstimate {
  /** How many times larger the larger number is: 1 when the estimate is right. */
  factor: number;
  /** “under”: more rows than estimated; “over”: fewer. */
  direction: "under" | "over" | "exact";
}

export interface NodeMetrics {
  nodeId: number;
  /** Milliseconds in this node and its children, over all loops. */
  inclusiveTime: number | null;
  /** Milliseconds in this node alone. */
  exclusiveTime: number | null;
  /** Share of the time of the whole statement in this node alone, from 0 to 100. */
  percent: number | null;
  /** Rows returned over all loops. */
  totalRows: number | null;
  estimate: RowEstimate | null;
  /** Buffers of this node alone, without its children. */
  exclusiveBuffers: Buffers | null;
}

export interface PlanAnalysis {
  metrics: NodeMetrics[];
  flags: PlanFlag[];
  /** Milliseconds of the whole statement: the execution time, or the time of the root node. */
  totalTime: number | null;
  /** The node with the most time of its own. */
  hottest: number | null;
}

const count = (value: number) => Math.round(value).toLocaleString("en");
const factor = (value: number) =>
  value >= 100 ? count(value) : value.toFixed(1).replace(/\.0$/, "");
const kb = (value: number) =>
  value >= 1024 ? `${(value / 1024).toFixed(1).replace(/\.0$/, "")} MB` : `${count(value)} kB`;
const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/**
 * Times per loop times the loops. Under Gather, the workers and the leader run the loops at the
 * same time, so the sum is divided by the number of processes.
 */
function inclusiveTime(node: PlanNode, processes: number): number | null {
  const time = node.actual?.totalTime ?? null;
  return time === null || !node.actual ? null : (time * node.actual.loops) / processes;
}

function subtract(node: Buffers, children: Buffers[]): Buffers {
  const minus = (pick: (b: Buffers) => number) =>
    Math.max(0, pick(node) - children.reduce((total, child) => total + pick(child), 0));
  return {
    shared: {
      hit: minus((b) => b.shared.hit),
      read: minus((b) => b.shared.read),
      dirtied: minus((b) => b.shared.dirtied),
      written: minus((b) => b.shared.written),
    },
    local: {
      hit: minus((b) => b.local.hit),
      read: minus((b) => b.local.read),
      dirtied: minus((b) => b.local.dirtied),
      written: minus((b) => b.local.written),
    },
    temp: { read: minus((b) => b.temp.read), written: minus((b) => b.temp.written) },
  };
}

/** Compares estimated and measured rows, both per loop, as PostgreSQL reports them. */
export function rowEstimate(node: PlanNode): RowEstimate | null {
  if (!node.actual || node.neverExecuted || node.planRows === null) return null;
  const actual = Math.max(node.actual.rows, 1);
  const planned = Math.max(node.planRows, 1);
  if (actual === planned) return { factor: 1, direction: "exact" };
  return actual > planned
    ? { factor: actual / planned, direction: "under" }
    : { factor: planned / actual, direction: "over" };
}

function seqScanFlag(node: PlanNode): PlanFlag | null {
  if (node.nodeType !== "Seq Scan") return null;
  const loops = node.actual?.loops ?? 1;
  const removed = num(node.raw["Rows Removed by Filter"]) ?? 0;
  const read = node.actual
    ? (node.actual.rows + removed) * loops
    : (node.planRows ?? 0) * (node.workers?.planned ?? 1);
  if (read < LARGE_SCAN_ROWS || node.neverExecuted) return null;
  const table = node.relation?.name ?? "a table";
  const filter = node.conditions.find((condition) => condition.name === "Filter");
  const kept = node.actual && read > 0 ? (node.actual.rows * loops) / read : null;
  return {
    id: "seq-scan-large",
    nodeId: node.id,
    title: `Sequential scan of ${count(read)} rows of “${table}”.`,
    detail:
      filter && kept !== null && kept < 0.5
        ? `The filter keeps ${(kept * 100).toFixed(kept < 0.01 ? 2 : 0)} % of the rows. An index on the columns of “${filter.value}” may let PostgreSQL read only those.`
        : filter
          ? `If the filter “${filter.value}” keeps only a few rows, an index on its columns may help.`
          : "Reading the whole table is right when the query needs most of its rows. Otherwise, add a condition that an index can serve.",
  };
}

function misestimateFlag(
  node: PlanNode,
  estimate: RowEstimate | null,
  stopsEarly: boolean,
): PlanFlag | null {
  if (!estimate || estimate.factor <= MISESTIMATE_FACTOR || !node.actual) return null;
  // Under a Limit, a node stops once there are enough rows: fewer rows than estimated are normal.
  if (stopsEarly && estimate.direction === "over") return null;
  const loops = node.actual.loops;
  if (Math.max(node.actual.rows, node.planRows ?? 0) * loops < MISESTIMATE_MIN_ROWS) return null;
  const planned = count(node.planRows ?? 0);
  const actual = count(node.actual.rows);
  return {
    id: "misestimate",
    nodeId: node.id,
    title: `${estimate.direction === "under" ? "Underestimated" : "Overestimated"} ${factor(estimate.factor)}×: ${planned} rows expected, ${actual} returned${loops > 1 ? " per loop" : ""}.`,
    detail:
      "Plans built on wrong estimates often pick the wrong join or scan. Run ANALYZE on the tables, raise the statistics target of the columns, or create extended statistics for columns that depend on each other.",
  };
}

function sortSpillFlag(node: PlanNode): PlanFlag | null {
  const type = node.raw["Sort Space Type"];
  const method = node.raw["Sort Method"];
  const external = typeof method === "string" && method.startsWith("external");
  if (type !== "Disk" && !external) return null;
  const used = num(node.raw["Sort Space Used"]);
  return {
    id: "sort-spill",
    nodeId: node.id,
    title: `The sort wrote ${used === null ? "its data" : kb(used)} to disk.`,
    detail:
      "The rows didn't fit into work_mem. Raise work_mem for this query, sort fewer or narrower rows, or use an index that returns them in order.",
  };
}

function hashSpillFlag(node: PlanNode): PlanFlag | null {
  const batches = num(node.raw["Hash Batches"]);
  const aggBatches = num(node.raw["HashAgg Batches"]);
  const disk = num(node.raw["Disk Usage"]);
  if (node.nodeType === "Hash" && batches !== null && batches > 1) {
    const original = num(node.raw["Original Hash Batches"]);
    return {
      id: "hash-spill",
      nodeId: node.id,
      title: `The hash table was split into ${count(batches)} batches on disk${original !== null && original < batches ? `, ${original === 1 ? "not one as planned" : `not ${count(original)} as planned`}` : ""}.`,
      detail:
        "The table didn't fit into work_mem (times hash_mem_multiplier). Raise work_mem, or hash the smaller side of the join.",
    };
  }
  if ((disk !== null && disk > 0) || (aggBatches !== null && aggBatches > 1)) {
    return {
      id: "hash-spill",
      nodeId: node.id,
      title: `The hash aggregate wrote ${disk === null ? "its groups" : kb(disk)} to disk${aggBatches !== null && aggBatches > 1 ? ` in ${count(aggBatches)} batches` : ""}.`,
      detail:
        "The groups didn't fit into work_mem (times hash_mem_multiplier). Raise work_mem, or group fewer rows.",
    };
  }
  return null;
}

function nestedLoopFlag(node: PlanNode): PlanFlag | null {
  if (node.nodeType !== "Nested Loop") return null;
  const inner = node.children.find((child) => child.relationship === "Inner");
  const loops = inner?.actual?.loops ?? 0;
  if (!inner || loops < MANY_LOOPS) return null;
  return {
    id: "nested-loop-loops",
    nodeId: node.id,
    title: `The nested loop ran its inner side ${count(loops)} times.`,
    detail: `Each row of the outer side runs “${inner.label}” again. If the outer side has more rows than estimated, a hash or merge join may be faster; check the estimates and the index of the inner side.`,
  };
}

function readsFlag(node: PlanNode, buffers: Buffers | null): PlanFlag | null {
  if (!buffers) return null;
  // Reads of temporary files belong to sorts and hashes that spill, which have flags of their own.
  const read = buffers.shared.read + buffers.local.read;
  if (read < HIGH_READ_BLOCKS) return null;
  return {
    id: "high-reads",
    nodeId: node.id,
    title: `Read ${count(read)} blocks (${kb(read * 8)}) that were not in the shared buffers.`,
    detail:
      "Reads from the disk or the cache of the system are slow. Read fewer rows or columns, or make the data fit into shared_buffers. Run the query again to see whether the reads came only from a cold cache.",
  };
}

/**
 * Computes how the time and the data split over the nodes of a plan, and flags patterns that are
 * often slow. Flags are hints for where to look, not a verdict.
 */
export function analyzePlan(plan: ExplainPlan): PlanAnalysis {
  const metrics: NodeMetrics[] = [];
  const processesOf = new Map<number, number>();
  const stopsEarly = new Set<number>();

  const visit = (node: PlanNode, processes: number, limited: boolean) => {
    processesOf.set(node.id, processes);
    if (limited) stopsEarly.add(node.id);
    // Children run in the processes of their parent, unless the parent gathers its workers.
    const forChildren =
      node.workers && (node.nodeType === "Gather" || node.nodeType === "Gather Merge")
        ? (node.workers.launched ?? node.workers.planned) + 1
        : processes;
    for (const child of node.children) {
      visit(child, forChildren, limited || node.nodeType === "Limit");
    }
  };
  visit(plan.root, 1, false);

  const inclusive = new Map(
    plan.nodes.map((node) => [node.id, inclusiveTime(node, processesOf.get(node.id) ?? 1)]),
  );
  const totalTime = plan.executionTime ?? inclusive.get(plan.root.id) ?? null;

  for (const node of plan.nodes) {
    const time = inclusive.get(node.id) ?? null;
    const exclusive =
      time === null
        ? null
        : Math.max(
            0,
            node.children.reduce((rest, child) => rest - (inclusive.get(child.id) ?? 0), time),
          );
    const children = node.children.flatMap((child) => (child.buffers ? [child.buffers] : []));
    metrics.push({
      nodeId: node.id,
      inclusiveTime: time,
      exclusiveTime: exclusive,
      percent:
        exclusive !== null && totalTime ? Math.min(100, (exclusive / totalTime) * 100) : null,
      totalRows: node.actual ? node.actual.rows * node.actual.loops : null,
      estimate: rowEstimate(node),
      exclusiveBuffers: node.buffers ? subtract(node.buffers, children) : null,
    });
  }

  const flags = plan.nodes.flatMap((node) => {
    const metric = metrics[node.id] as NodeMetrics;
    return [
      seqScanFlag(node),
      misestimateFlag(node, metric.estimate, stopsEarly.has(node.id)),
      sortSpillFlag(node),
      hashSpillFlag(node),
      nestedLoopFlag(node),
      readsFlag(node, metric.exclusiveBuffers),
    ].filter((flag) => flag !== null);
  });

  let hottest: number | null = null;
  for (const metric of metrics) {
    const best = hottest === null ? null : (metrics[hottest]?.exclusiveTime ?? null);
    if (metric.exclusiveTime !== null && (best === null || metric.exclusiveTime > best)) {
      hottest = metric.nodeId;
    }
  }
  return { metrics, flags, totalTime, hottest };
}
