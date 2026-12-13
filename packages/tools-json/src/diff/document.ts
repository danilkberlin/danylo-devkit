import { decode, isContainer, type JsonTree, keyOf, valueText } from "../tree/tree";
import { ignoredNodes, type Step } from "./ignore";

/** One side of a comparison. */
export interface Document {
  tree: JsonTree;
  /** 1 for the nodes to leave out. */
  ignored: Uint8Array;
  /** Two values are equal, apart from ignored parts, if they have the same id here. */
  ids: number[];
}

/** Gives equal values the same id, in all documents that it reads. */
export class DocumentReader {
  private readonly known = new Map<string, number>();

  constructor(
    private readonly ignore: readonly Step[],
    private readonly ignoreOrder: boolean,
  ) {}

  read(tree: JsonTree): Document {
    const document = { tree, ignored: ignoredNodes(tree, this.ignore), ids: [] as number[] };
    // Backwards, so that the children of a node have their ids before the node itself.
    const ids = new Array<number>(tree.types.length).fill(-1);
    document.ids = ids;
    for (let node = ids.length - 1; node >= 0; node--) {
      const content = this.content(document, node);
      let id = this.known.get(content);
      if (id === undefined) {
        id = this.known.size;
        this.known.set(content, id);
      }
      ids[node] = id;
    }
    return document;
  }

  /** Text that only equal values have in common. */
  private content(document: Document, node: number): string {
    const { tree, ids } = document;
    switch (tree.types[node]) {
      case "object": {
        const parts = [...properties(document, node)].map(
          ([key, child]) => `${JSON.stringify(key)}:${ids[child]}`,
        );
        return `{${parts.sort().join()}`;
      }
      case "array": {
        const parts = items(document, node).map((child) => ids[child] ?? -1);
        if (this.ignoreOrder) parts.sort((a, b) => a - b);
        return `[${parts.join()}`;
      }
      case "string":
        return `"${decode(valueText(tree, node))}`;
      case "number":
        return normalNumber(valueText(tree, node));
      default:
        return valueText(tree, node);
    }
  }
}

/** The items of an array, without ignored ones. */
export function items({ tree, ignored }: Document, node: number): number[] {
  return children(tree, node).filter((child) => ignored[child] !== 1);
}

/** The properties of an object, without ignored ones. The last of duplicate keys counts. */
export function properties({ tree, ignored }: Document, node: number): Map<string, number> {
  const nodes = new Map<string, number>();
  for (const child of children(tree, node))
    if (ignored[child] !== 1) nodes.set(keyOf(tree, child) ?? "", child);
  return nodes;
}

/** The id of an item's property that tells it apart from other items; `null` without one. */
export function identity({ tree, ids }: Document, node: number, key: string): number | null {
  if (tree.types[node] !== "object") return null;
  const child = children(tree, node).findLast((child) => keyOf(tree, child) === key);
  return child === undefined || isContainer(tree, child) ? null : (ids[child] ?? null);
}

function children(tree: JsonTree, node: number): number[] {
  const nodes: number[] = [];
  const end = tree.nexts[node] ?? 0;
  for (let child = node + 1; child < end; child = tree.nexts[child] ?? end) nodes.push(child);
  return nodes;
}

/**
 * The same text for all ways to write a number: `1.0`, `10e-1` and `1` are equal.
 * Digits are never rounded, so 9007199254740993 and 9007199254740992 are different.
 */
export function normalNumber(number: string): string {
  const [, sign = "", whole = "", fraction = "", exponent = "0"] =
    /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(number) ?? [];
  const digits = whole + fraction;
  let start = 0;
  let end = digits.length;
  while (digits[start] === "0") start++;
  if (start === end) return "0";
  // Exponents beyond the safe integers are only compared as they are written.
  if (exponent.length > 15) return number;
  while (digits[end - 1] === "0") end--;
  const power = Number(exponent) - fraction.length + digits.length - end;
  return `${sign}${digits.slice(start, end)}e${power}`;
}
