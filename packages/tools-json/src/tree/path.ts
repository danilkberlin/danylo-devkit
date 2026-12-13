import { type JsonTree, keyOf } from "./tree";

// RFC 9535, `member-name-shorthand`: everything above ASCII is allowed.
const JSONPATH_NAME = /^[A-Za-z_\u0080-￿][\w\u0080-￿]*$/;
const JS_NAME = /^[\p{ID_Start}$_][\p{ID_Continue}$‌‍]*$/u;

/** Keys and array positions from the root to a node. */
function segments(tree: JsonTree, node: number): (string | number)[] {
  const path: (string | number)[] = [];
  for (let current = node; current > 0; current = tree.parents[current] ?? 0)
    path.push(keyOf(tree, current) ?? tree.indexes[current] ?? 0);
  return path.reverse();
}

/** The node's normal JSONPath (RFC 9535), with the short notation where a key allows it. */
export function jsonPath(tree: JsonTree, node: number): string {
  const path = segments(tree, node).map((segment) => {
    if (typeof segment === "number") return `[${segment}]`;
    return JSONPATH_NAME.test(segment) ? `.${segment}` : `[${singleQuoted(segment)}]`;
  });
  return `$${path.join("")}`;
}

/** JavaScript that reads the node from a variable called `data`. */
export function jsPath(tree: JsonTree, node: number): string {
  const path = segments(tree, node).map((segment) => {
    if (typeof segment === "number") return `[${segment}]`;
    return JS_NAME.test(segment) ? `.${segment}` : `[${JSON.stringify(segment)}]`;
  });
  return `data${path.join("")}`;
}

function singleQuoted(text: string): string {
  // JSON's escape sequences are valid in JSONPath too, except for the quotes.
  const escaped = JSON.stringify(text).slice(1, -1).replaceAll('\\"', '"').replaceAll("'", "\\'");
  return `'${escaped}'`;
}
