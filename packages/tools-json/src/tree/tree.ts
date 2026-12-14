import { Scanner } from "../format/scanner";

export type NodeType = "object" | "array" | "string" | "number" | "boolean" | "null";

/** More nodes than this aren't shown as a tree: the list would be taller than browsers allow. */
export const MAX_TREE_NODES = 500_000;

/**
 * The values of a JSON document, in document order, so node 0 is the root and the
 * descendants of a node directly follow it. One array per property keeps large trees small.
 */
export interface JsonTree {
  text: string;
  types: NodeType[];
  /** Parent node; -1 for the root. */
  parents: number[];
  /** Position among the siblings. */
  indexes: number[];
  depths: number[];
  /** Offset of the key's opening quote; -1 for array items and the root. */
  keys: number[];
  /** The value's range in the text. */
  starts: number[];
  ends: number[];
  /** Number of direct children. */
  sizes: number[];
  /** The node after the last descendant. */
  nexts: number[];
}

/**
 * Builds the tree of valid JSON, such as the output of `formatJson`.
 * Returns `null` when it has more than `MAX_TREE_NODES` nodes.
 */
export function buildTree(text: string, maxNodes = MAX_TREE_NODES): JsonTree | null {
  const tree: JsonTree = {
    text,
    types: [],
    parents: [],
    indexes: [],
    depths: [],
    keys: [],
    starts: [],
    ends: [],
    sizes: [],
    nexts: [],
  };
  const { types, parents, indexes, depths, keys, starts, ends, sizes, nexts } = tree;
  const scanner = new Scanner(text);
  let parent = -1;

  for (;;) {
    let char = scanner.peek();
    if (char === ",") {
      scanner.offset++;
      char = scanner.peek();
    }
    if (char === "}" || char === "]") {
      scanner.offset++;
      ends[parent] = scanner.offset;
      nexts[parent] = types.length;
      parent = parents[parent] ?? -1;
      if (parent === -1) return tree;
      continue;
    }

    const node = types.length;
    if (node >= maxNodes) return null;
    let key = -1;
    if (types[parent] === "object") {
      key = scanner.offset;
      scanner.string();
      scanner.peek();
      scanner.offset++; // The colon.
      char = scanner.peek();
    }
    const type = typeOf(char);
    parents.push(parent);
    types.push(type);
    keys.push(key);
    depths.push(parent === -1 ? 0 : (depths[parent] ?? 0) + 1);
    indexes.push(parent === -1 ? 0 : (sizes[parent] ?? 0));
    if (parent !== -1) sizes[parent] = (sizes[parent] ?? 0) + 1;
    sizes.push(0);
    starts.push(scanner.offset);

    if (type === "object" || type === "array") {
      scanner.offset++;
      ends.push(-1);
      nexts.push(-1);
      parent = node;
      continue;
    }
    if (type === "string") scanner.string();
    else scanner.scalar();
    ends.push(scanner.offset);
    nexts.push(node + 1);
    if (parent === -1) return tree;
  }
}

function typeOf(char: string): NodeType {
  switch (char) {
    case "{":
      return "object";
    case "[":
      return "array";
    case '"':
      return "string";
    case "t":
    case "f":
      return "boolean";
    case "n":
      return "null";
    default:
      return "number";
  }
}

export function isContainer(tree: JsonTree, node: number): boolean {
  return tree.types[node] === "object" || tree.types[node] === "array";
}

/** The direct children of a node, in document order. */
export function childNodes(tree: JsonTree, node: number): number[] {
  const nodes: number[] = [];
  const end = tree.nexts[node] ?? 0;
  for (let child = node + 1; child < end; child = tree.nexts[child] ?? end) nodes.push(child);
  return nodes;
}

/** The JSON text of a node, as it is in the document. */
export function valueText(tree: JsonTree, node: number): string {
  return tree.text.slice(tree.starts[node], tree.ends[node]);
}

/** A node's value to paste elsewhere: text without quotes, or JSON that starts at the margin. */
export function copyableValue(tree: JsonTree, node: number): string {
  const text = valueText(tree, node);
  if (tree.types[node] === "string") return decode(text);
  // The closing bracket is indented as far as the line that the value starts on.
  const margin = /\n[\t ]*(?=[\]}]$)/.exec(text)?.[0];
  return margin === undefined ? text : text.replaceAll(margin, "\n");
}

/** The key of an object's property; `null` for array items and the root. */
export function keyOf(tree: JsonTree, node: number): string | null {
  const offset = tree.keys[node] ?? -1;
  if (offset === -1) return null;
  const scanner = new Scanner(tree.text);
  scanner.offset = offset;
  return decode(scanner.string());
}

/** Text of a JSON string without its quotes and escape sequences. */
export function decode(json: string): string {
  return json.includes("\\") ? (JSON.parse(json) as string) : json.slice(1, -1);
}

/** The nodes to show when the given ones are collapsed. */
export function visibleNodes(tree: JsonTree, collapsed: ReadonlySet<number>): number[] {
  const visible: number[] = [];
  for (let node = 0; node < tree.types.length;) {
    visible.push(node);
    node = collapsed.has(node) ? (tree.nexts[node] ?? Infinity) : node + 1;
  }
  return visible;
}

/** All objects and arrays that contain something, except the root. */
export function collapsibleNodes(tree: JsonTree): Set<number> {
  const nodes = new Set<number>();
  for (let node = 1; node < tree.types.length; node++) if (tree.sizes[node]) nodes.add(node);
  return nodes;
}

/** Nodes whose key or value contains the text, ignoring case. Objects and arrays match by key. */
export function searchTree(tree: JsonTree, query: string): number[] {
  const needle = query.toLowerCase();
  if (needle === "") return [];
  const found: number[] = [];
  for (let node = 0; node < tree.types.length; node++) {
    const value = () => {
      if (isContainer(tree, node)) return "";
      const text = valueText(tree, node);
      return tree.types[node] === "string" ? decode(text) : text;
    };
    if (keyOf(tree, node)?.toLowerCase().includes(needle) || value().toLowerCase().includes(needle))
      found.push(node);
  }
  return found;
}
