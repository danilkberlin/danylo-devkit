import type { ToolError } from "@devkit/core";

import { minifyJson } from "../format/format";
import { jsonPath } from "../tree/path";
import { buildTree, type JsonTree, MAX_TREE_NODES } from "../tree/tree";
import { longestIncreasing, pairEqual, pairInOrder, type Partners } from "./arrays";
import { type Document, DocumentReader, identity, items, properties } from "./document";
import { parsePattern, type Step } from "./ignore";

/**
 * How the items of two arrays are matched:
 * - `index`: by position.
 * - `key`: by a property such as `id`. Finds items that moved.
 * - `lcs`: the longest common subsequence, so that an insertion doesn't change what follows.
 */
export type ArrayStrategy = "index" | "key" | "lcs";

export interface DiffOptions {
  arrays?: ArrayStrategy;
  /** The property that identifies items, for the strategy `key`. */
  key?: string;
  /** Arrays with the same items in another order are equal. */
  ignoreOrder?: boolean;
  /** Paths to leave out, see `parsePattern`. */
  ignore?: readonly string[];
}

export type ChangeType = "added" | "removed" | "changed" | "type-changed" | "moved";

/** Where a value is in one of the two texts. */
export interface Place {
  /** JSONPath. */
  path: string;
  /** Offset of the property's key; -1 for array items and the root. */
  key: number;
  /** The range of the value. */
  start: number;
  end: number;
}

export interface Change {
  type: ChangeType;
  /** `null` for added values. */
  left: Place | null;
  /** `null` for removed values. */
  right: Place | null;
  /** For added and removed values: the offset in the other text where they are missing. */
  gap: number | null;
}

export interface JsonDiff {
  /** In the order of the right document, with removed values where they were. */
  changes: Change[];
  counts: Record<ChangeType, number>;
}

export interface DiffProblem extends ToolError {
  /** The input that has the problem. */
  source: "left" | "right" | "ignore";
}

/** A `Result` that also tells which input has a problem. */
export type DiffResult =
  { ok: true; value: JsonDiff; warnings: DiffProblem[] } | { ok: false; error: DiffProblem };

/** Compares two JSON documents by structure: formatting and the order of keys don't matter. */
export function diffJson(
  left: string,
  right: string,
  { arrays = "lcs", key = "id", ignoreOrder = false, ignore = [] }: DiffOptions = {},
): DiffResult {
  const before = read(left, "left");
  if (!before.ok) return before;
  const after = read(right, "right");
  if (!after.ok) return after;

  const steps: Step[] = [];
  for (const pattern of ignore) {
    if (pattern.trim() === "") continue;
    const step = parsePattern(pattern.trim());
    if (!step) return invalidPattern(pattern.trim());
    steps.push(step);
  }

  const reader = new DocumentReader(steps, ignoreOrder);
  const comparison = new Comparison(
    reader.read(before.tree),
    reader.read(after.tree),
    arrays,
    key,
    ignoreOrder,
  );
  return {
    ok: true,
    value: comparison.run(),
    warnings: [...before.warnings, ...after.warnings],
  };
}

type Input =
  { ok: true; tree: JsonTree; warnings: DiffProblem[] } | { ok: false; error: DiffProblem };

function read(text: string, source: "left" | "right"): Input {
  const checked = minifyJson(text);
  if (!checked.ok) return { ok: false, error: { ...checked.error, source } };
  const tree = buildTree(text);
  if (!tree) {
    const error: DiffProblem = {
      code: "too-many-values",
      message: `The JSON has more than ${MAX_TREE_NODES.toLocaleString("en")} values.`,
      hint: "Compare a smaller part of it.",
      severity: "error",
      source,
    };
    return { ok: false, error };
  }
  const warnings = checked.warnings.map((warning) => ({
    ...warning,
    // The formatter keeps both, the comparison doesn't.
    ...(warning.code === "duplicate-key" && { hint: "Only the last one is compared." }),
    source,
  }));
  return { ok: true, tree, warnings };
}

function invalidPattern(pattern: string): DiffResult {
  return {
    ok: false,
    error: {
      code: "invalid-ignore-path",
      message: `“${pattern}” is not a path that can be ignored.`,
      hint: "Use a key such as updatedAt or *_at, or a path such as $.users[*].id.",
      severity: "error",
      source: "ignore",
    },
  };
}

class Comparison {
  private readonly changes: Change[] = [];
  private readonly counts: JsonDiff["counts"] = {
    added: 0,
    removed: 0,
    changed: 0,
    "type-changed": 0,
    moved: 0,
  };

  constructor(
    private readonly left: Document,
    private readonly right: Document,
    private readonly strategy: ArrayStrategy,
    private readonly key: string,
    private readonly ignoreOrder: boolean,
  ) {}

  run(): JsonDiff {
    this.compare(0, 0);
    return { changes: this.changes, counts: this.counts };
  }

  private compare(left: number, right: number): void {
    if (this.left.ids[left] === this.right.ids[right]) return;
    const type = this.left.tree.types[left];
    if (type !== this.right.tree.types[right]) this.add("type-changed", left, right);
    else if (type === "object") this.objects(left, right);
    else if (type === "array") this.arrays(left, right);
    else this.add("changed", left, right);
  }

  private objects(left: number, right: number): void {
    const before = properties(this.left, left);
    const after = properties(this.right, right);
    const partners = pairEqual([...before.keys()], [...after.keys()]);
    this.children([left, right], [...before.values()], [...after.values()], partners);
  }

  private arrays(left: number, right: number): void {
    const before = items(this.left, left);
    const after = items(this.right, right);
    const { partners, moved } = this.pairItems(before, after);
    this.children([left, right], before, after, partners, moved);
  }

  /** Reports the differences between the children of two nodes, given which belong together. */
  private children(
    parents: [left: number, right: number],
    left: readonly number[],
    right: readonly number[],
    partners: Partners,
    moved?: ReadonlySet<number>,
  ): void {
    const paired = new Set(partners);
    // Where the last children end that both sides have, or the brackets of the parents.
    let leftEnd = (this.left.tree.starts[parents[0]] ?? 0) + 1;
    let rightEnd = (this.right.tree.starts[parents[1]] ?? 0) + 1;
    let reported = 0;
    const reportRemoved = (end: number) => {
      for (; reported < end; reported++)
        if (!paired.has(reported)) this.add("removed", left[reported], undefined, rightEnd);
    };
    for (const [index, node] of right.entries()) {
      const partner = left[partners[index] ?? -1];
      if (partner === undefined) {
        this.add("added", undefined, node, leftEnd);
        continue;
      }
      reportRemoved(partners[index] ?? 0);
      if (moved?.has(index)) this.add("moved", partner, node);
      this.compare(partner, node);
      leftEnd = this.left.tree.ends[partner] ?? leftEnd;
      rightEnd = this.right.tree.ends[node] ?? rightEnd;
    }
    reportRemoved(left.length);
  }

  private pairItems(
    left: readonly number[],
    right: readonly number[],
  ): { partners: Partners; moved?: ReadonlySet<number> } {
    if (this.strategy === "key") {
      const before = left.map((node) => identity(this.left, node, this.key));
      const after = right.map((node) => identity(this.right, node, this.key));
      // Arrays of other things, such as numbers, are compared without a key.
      if ([...before, ...after].some((id) => id !== null)) {
        // Items without the key are only matched if they are equal.
        const partners = pairEqual(
          before.map((id, index) => (id === null ? `=${this.left.ids[left[index] ?? 0]}` : id)),
          after.map((id, index) => (id === null ? `=${this.right.ids[right[index] ?? 0]}` : id)),
        );
        return this.ignoreOrder ? { partners } : { partners, moved: movedItems(partners) };
      }
    }
    if (!this.ignoreOrder && this.strategy === "index") {
      // Not the position in the lists, which don't have the ignored items.
      const index = (document: Document) => (node: number) => document.tree.indexes[node];
      return { partners: pairEqual(left.map(index(this.left)), right.map(index(this.right))) };
    }
    const before = left.map((node) => this.left.ids[node]);
    const after = right.map((node) => this.right.ids[node]);
    const partners = this.ignoreOrder ? pairEqual(before, after) : pairInOrder(before, after);
    this.pairRest(left, right, partners);
    return { partners };
  }

  /**
   * Pairs items of the same type between two pairs, so that a changed item is compared with
   * what it was before instead of being reported as removed and added.
   */
  private pairRest(left: readonly number[], right: readonly number[], partners: Partners): void {
    const pairGap = (leftGap: number[], rightGap: number[]) => {
      const before = leftGap.map((index) => this.left.tree.types[left[index] ?? 0]);
      const after = rightGap.map((index) => this.right.tree.types[right[index] ?? 0]);
      const found = this.ignoreOrder ? pairEqual(before, after) : pairInOrder(before, after);
      for (const [position, index] of rightGap.entries())
        partners[index] = leftGap[found[position] ?? -1] ?? -1;
    };

    if (this.ignoreOrder) {
      // Without an order, all that is left is one gap.
      const paired = new Set(partners);
      pairGap(
        [...left.keys()].filter((index) => !paired.has(index)),
        [...right.keys()].filter((index) => partners[index] === -1),
      );
      return;
    }
    let free = 0;
    let gap: number[] = [];
    for (let index = 0; index <= right.length; index++) {
      const partner = index === right.length ? left.length : (partners[index] ?? -1);
      if (partner === -1) {
        gap.push(index);
        continue;
      }
      if (gap.length > 0 && partner > free)
        pairGap(
          Array.from({ length: partner - free }, (_, offset) => free + offset),
          gap,
        );
      free = partner + 1;
      gap = [];
    }
  }

  private add(
    type: ChangeType,
    left: number | undefined,
    right: number | undefined,
    gap: number | null = null,
  ): void {
    this.counts[type]++;
    this.changes.push({
      type,
      left: left === undefined ? null : place(this.left.tree, left),
      right: right === undefined ? null : place(this.right.tree, right),
      gap,
    });
  }
}

/** The fewest items that have to move to get from the left order to the right one. */
function movedItems(partners: Partners): Set<number> {
  const pairs = [...partners.entries()].filter(([, partner]) => partner !== -1);
  const inOrder = new Set(longestIncreasing(pairs.map(([, partner]) => partner)));
  return new Set(pairs.filter((_, index) => !inOrder.has(index)).map(([index]) => index));
}

function place(tree: JsonTree, node: number): Place {
  return {
    path: jsonPath(tree, node),
    key: tree.keys[node] ?? -1,
    start: tree.starts[node] ?? 0,
    end: tree.ends[node] ?? 0,
  };
}
