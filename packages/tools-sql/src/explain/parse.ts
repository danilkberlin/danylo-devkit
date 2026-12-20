import { err, ok, positionAt, type Result, type ToolError } from "@devkit/core";

import { MAX_LENGTH } from "../errors";
import type {
  BlockCounts,
  Buffers,
  ExplainPlan,
  IoTiming,
  NodeKind,
  PlanNode,
  Trigger,
} from "./model";

type Json = Record<string, unknown>;

/** Deeper plans are not real: PostgreSQL itself stops far earlier. */
const MAX_DEPTH = 500;

const RUN_EXPLAIN =
  "Run EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) followed by your query, and paste what it returns.";

/** Keys that hold conditions and keys of a node, in the order the text format shows them. */
const CONDITIONS = [
  "Cache Key",
  "Group Key",
  "Sort Key",
  "Presorted Key",
  "Hash Cond",
  "Merge Cond",
  "Index Cond",
  "Recheck Cond",
  "TID Cond",
  "Join Filter",
  "Filter",
  "One-Time Filter",
];

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const str = (value: unknown): string | null => (typeof value === "string" ? value : null);
const sum = (...values: (number | null)[]): number | null =>
  values.every((value) => value === null) ? null : values.reduce<number>((a, b) => a + (b ?? 0), 0);

/**
 * Removes what psql adds around a result: the column name, the line under it, the “+” at the end
 * of continued lines and the count of rows.
 */
function stripPsql(text: string): string {
  const lines = text.split(/\r?\n/);
  const decorated = lines.some((line) => /^\s*QUERY PLAN\s*$/.test(line) || /\s\+$/.test(line));
  if (!decorated) return text;
  return lines
    .filter((line) => !/^\s*QUERY PLAN\s*$/.test(line) && !/^-+$/.test(line.trim()))
    .filter((line) => !/^\s*\(\d+ rows?\)\s*$/.test(line))
    .map((line) => line.replace(/\s\+$/, ""))
    .join("\n");
}

/** The position that JSON.parse names in its message, in V8 or Firefox. */
function errorPosition(text: string, message: string): { line: number; column: number } | null {
  const lineColumn = /line (\d+) column (\d+)/.exec(message);
  if (lineColumn) return { line: Number(lineColumn[1]), column: Number(lineColumn[2]) };
  const offset = /position (\d+)/.exec(message);
  return offset ? positionAt(text, Number(offset[1])) : null;
}

/** Finds the object with the plan: a plain result, or one wrapped by a database client. */
function findStatement(value: unknown, warnings: ToolError[]): Json | null {
  if (Array.isArray(value)) {
    if (value.length > 1) {
      warnings.push({
        code: "several-plans",
        message: `The text has ${value.length} plans. Only the first one is read.`,
        hint: "Explain one statement at a time.",
        severity: "warning",
      });
    }
    return findStatement(value[0], warnings);
  }
  if (!isObject(value)) return null;
  // Clients such as DBeaver export the result as rows with a column “QUERY PLAN”.
  const column = value["QUERY PLAN"];
  if (column !== undefined) {
    if (typeof column !== "string") return findStatement(column, warnings);
    try {
      return findStatement(JSON.parse(column), warnings);
    } catch {
      return null;
    }
  }
  if (isObject(value.Plan)) return value;
  // Only the plan of the statement, without the times around it.
  if (typeof value["Node Type"] === "string") return { Plan: value };
  return null;
}

function blocks(node: Json, prefix: "Shared" | "Local"): BlockCounts {
  return {
    hit: num(node[`${prefix} Hit Blocks`]) ?? 0,
    read: num(node[`${prefix} Read Blocks`]) ?? 0,
    dirtied: num(node[`${prefix} Dirtied Blocks`]) ?? 0,
    written: num(node[`${prefix} Written Blocks`]) ?? 0,
  };
}

function readBuffers(node: Json): Buffers | null {
  if (num(node["Shared Hit Blocks"]) === null && num(node["Shared Read Blocks"]) === null)
    return null;
  return {
    shared: blocks(node, "Shared"),
    local: blocks(node, "Local"),
    temp: {
      read: num(node["Temp Read Blocks"]) ?? 0,
      written: num(node["Temp Written Blocks"]) ?? 0,
    },
  };
}

function timing(read: number | null, write: number | null): IoTiming | null {
  return read === null && write === null ? null : { read: read ?? 0, write: write ?? 0 };
}

/** Up to PostgreSQL 16, “I/O Read Time”; since 17, shared and local apart. */
const readIo = (node: Json) =>
  timing(
    num(node["I/O Read Time"]) ??
      sum(num(node["Shared I/O Read Time"]), num(node["Local I/O Read Time"])),
    num(node["I/O Write Time"]) ??
      sum(num(node["Shared I/O Write Time"]), num(node["Local I/O Write Time"])),
  );

function kindOf(relationship: string | null, subplanName: string | null): NodeKind {
  if (subplanName?.startsWith("CTE ")) return "cte";
  if (relationship === "InitPlan") return "init-plan";
  if (relationship === "SubPlan") return "sub-plan";
  return "node";
}

const AGGREGATES: Readonly<Record<string, string>> = {
  Hashed: "HashAggregate",
  Sorted: "GroupAggregate",
  Mixed: "MixedAggregate",
};
const JOINS = new Set(["Hash Join", "Merge Join", "Nested Loop"]);

/** The name of a node as the text format of EXPLAIN shows it. */
export function nodeLabel(node: Json): string {
  const type = str(node["Node Type"]) ?? "Unknown";
  const strategy = str(node.Strategy);
  let name = type;
  if (type === "Aggregate") {
    name = AGGREGATES[strategy ?? ""] ?? "Aggregate";
    const partial = str(node["Partial Mode"]);
    if (partial === "Partial" || partial === "Finalize") name = `${partial} ${name}`;
  } else if (type === "SetOp") {
    name = `${strategy === "Hashed" ? "HashSetOp" : "SetOp"} ${str(node.Command) ?? ""}`.trim();
  } else if (type === "ModifyTable") {
    name = str(node.Operation) ?? type;
  } else if (JOINS.has(type)) {
    const join = str(node["Join Type"]);
    if (join && join !== "Inner") {
      name =
        type === "Nested Loop"
          ? `Nested Loop ${join} Join`
          : type.replace(" Join", ` ${join} Join`);
    }
  }
  if (node["Parallel Aware"] === true) name = `Parallel ${name}`;
  if (node["Scan Direction"] === "Backward") name = `${name} Backward`;

  const index = str(node["Index Name"]);
  if (index) name = `${name} using ${index}`;
  const alias = str(node.Alias);
  const target =
    str(node["Relation Name"]) ??
    str(node["CTE Name"]) ??
    str(node["Function Name"]) ??
    str(node["Table Function Name"]);
  if (target) {
    const schema = str(node.Schema);
    const qualified = schema ? `${schema}.${target}` : target;
    name = `${name} on ${qualified}${alias && alias !== target ? ` ${alias}` : ""}`;
  } else if (alias && /Scan$/.test(type)) {
    name = `${name} on ${alias}`;
  }
  return name;
}

function conditions(node: Json): { name: string; value: string }[] {
  return CONDITIONS.flatMap((name) => {
    const value = node[name];
    if (typeof value === "string") return [{ name, value }];
    if (Array.isArray(value)) return [{ name, value: value.map(String).join(", ") }];
    return [];
  });
}

interface Context {
  analyzed: boolean;
  nodes: PlanNode[];
  warnings: ToolError[];
}

function readNode(node: Json, depth: number, context: Context): PlanNode {
  if (depth > MAX_DEPTH) throw new RangeError("too deep");
  const nodeType = str(node["Node Type"]);
  if (nodeType === null) {
    context.warnings.push({
      code: "no-node-type",
      message: `Node ${context.nodes.length + 1} has no “Node Type”.`,
      hint: "Paste the plan as EXPLAIN returns it, without changes.",
      severity: "warning",
    });
  }
  const relationship = str(node["Parent Relationship"]);
  const subplanName = str(node["Subplan Name"]);
  const relationName = str(node["Relation Name"]);
  const loops = num(node["Actual Loops"]);
  const rows = num(node["Actual Rows"]);
  const startup = num(node["Startup Cost"]);
  const total = num(node["Total Cost"]);
  const planned = num(node["Workers Planned"]);

  const result: PlanNode = {
    id: context.nodes.length,
    depth,
    nodeType: nodeType ?? "Unknown",
    label: nodeLabel(node),
    kind: kindOf(relationship, subplanName),
    relationship,
    subplanName,
    relation: relationName
      ? { schema: str(node.Schema), name: relationName, alias: str(node.Alias) }
      : null,
    index: str(node["Index Name"]),
    cte: str(node["CTE Name"]),
    joinType: str(node["Join Type"]),
    cost: startup === null || total === null ? null : { startup, total },
    planRows: num(node["Plan Rows"]),
    planWidth: num(node["Plan Width"]),
    actual:
      loops === null && rows === null
        ? null
        : {
            startupTime: num(node["Actual Startup Time"]),
            totalTime: num(node["Actual Total Time"]),
            rows: rows ?? 0,
            loops: loops ?? 0,
          },
    neverExecuted: context.analyzed && loops === 0,
    buffers: readBuffers(node),
    io: readIo(node),
    tempIo: timing(num(node["Temp I/O Read Time"]), num(node["Temp I/O Write Time"])),
    workers: planned === null ? null : { planned, launched: num(node["Workers Launched"]) },
    conditions: conditions(node),
    raw: Object.fromEntries(Object.entries(node).filter(([key]) => key !== "Plans")),
    children: [],
  };
  context.nodes.push(result);

  const plans = node.Plans;
  if (Array.isArray(plans)) {
    for (const child of plans) {
      if (isObject(child)) result.children.push(readNode(child, depth + 1, context));
    }
  }
  return result;
}

function readTriggers(value: unknown): Trigger[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isObject).map((trigger) => ({
    name: str(trigger["Trigger Name"]) ?? str(trigger["Constraint Name"]) ?? "Trigger",
    relation: str(trigger.Relation),
    time: num(trigger.Time),
    calls: num(trigger.Calls),
  }));
}

function readSettings(value: unknown): Record<string, string> {
  if (!isObject(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([name, setting]) =>
      typeof setting === "string" ? [[name, setting]] : [],
    ),
  );
}

function jitTime(value: unknown): number | null {
  if (!isObject(value) || !isObject(value.Timing)) return null;
  return num(value.Timing.Total);
}

/** Notes about what the plan lacks, so that its numbers are not misread. */
function notes(plan: ExplainPlan): ToolError[] {
  if (!plan.analyzed) {
    return [
      {
        code: "estimates-only",
        message: "The plan has estimates only, without measured times and rows.",
        hint: "Add ANALYZE to measure them: EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON). Be careful: it runs the query, also an UPDATE or DELETE.",
        severity: "info",
      },
    ];
  }
  const result: ToolError[] = [];
  if (plan.root.actual?.totalTime === null) {
    result.push({
      code: "no-timing",
      message: "The plan has measured rows but no times, as with TIMING OFF.",
      hint: "Leave out TIMING OFF to see where the time goes.",
      severity: "info",
    });
  }
  if (!plan.buffers) {
    result.push({
      code: "no-buffers",
      message: "The plan doesn't say how much data each step read.",
      hint: "Add BUFFERS: EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON).",
      severity: "info",
    });
  }
  return result;
}

/**
 * Reads the output of `EXPLAIN (FORMAT JSON)` of PostgreSQL, with or without ANALYZE and BUFFERS,
 * into a tree of nodes. Accepts the output as psql prints it and as database clients export it.
 */
export function parseExplain(text: string): Result<ExplainPlan> {
  if (text.trim() === "") {
    // Not a mistake: there is nothing yet.
    return {
      ok: false,
      error: {
        code: "empty-input",
        message: "There is no plan to read.",
        hint: RUN_EXPLAIN,
        line: 1,
        column: 1,
        severity: "info",
      },
    };
  }
  if (text.length > MAX_LENGTH) {
    return err({
      code: "too-large",
      message: `The plan is larger than ${MAX_LENGTH / 1024 / 1024} MB.`,
      hint: "Explain a smaller part of the query.",
    });
  }

  const json = stripPsql(text);
  const start = json.trimStart()[0];
  if (start !== "[" && start !== "{") {
    const textFormat = /\bcost=\d|\bactual time=|^[ \t]*->/m.test(json);
    return err({
      code: textFormat ? "text-format" : "not-json",
      message: textFormat
        ? "This is a plan in the text format, which the tool can't read."
        : "This is not a plan in JSON.",
      hint: RUN_EXPLAIN,
      line: 1,
      column: 1,
    });
  }

  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (error) {
    const position =
      json === text && error instanceof Error ? errorPosition(text, error.message) : null;
    return err({
      code: "invalid-json",
      message: "The plan is not valid JSON.",
      hint: "Copy the whole output of EXPLAIN, from the first “[” to the last “]”.",
      ...position,
    });
  }

  const warnings: ToolError[] = [];
  const statement = findStatement(value, warnings);
  if (!statement) {
    return err({
      code: "not-explain",
      message: "This JSON is not a plan from EXPLAIN.",
      hint: RUN_EXPLAIN,
    });
  }

  const rootJson = statement.Plan as Json;
  const analyzed = num(rootJson["Actual Loops"]) !== null || num(rootJson["Actual Rows"]) !== null;
  const context: Context = { analyzed, nodes: [], warnings };
  let root: PlanNode;
  try {
    root = readNode(rootJson, 0, context);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return err({
      code: "too-deep",
      message: `The plan is nested more than ${MAX_DEPTH} levels deep.`,
      hint: "Explain a smaller part of the query.",
    });
  }

  const plan: ExplainPlan = {
    root,
    nodes: context.nodes,
    analyzed,
    buffers: context.nodes.some((node) => node.buffers !== null),
    planningTime: num(statement["Planning Time"]),
    executionTime: num(statement["Execution Time"]),
    triggers: readTriggers(statement.Triggers),
    jitTime: jitTime(statement.JIT),
    settings: readSettings(statement.Settings),
  };
  return ok(plan, [...warnings, ...notes(plan)]);
}
