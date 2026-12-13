import type { EditorMark } from "@devkit/editor";

/** Text colors of the parts of a token, the same in the input and above the decoded parts. */
export const PART_COLORS = {
  header: "text-syntax-property",
  payload: "text-syntax-keyword",
  signature: "text-syntax-type",
} as const;

const COLORS = Object.values(PART_COLORS);

/** Colors the parts of the token in the input. */
export function markParts(text: string): EditorMark[] {
  const start = /^\s*(?:authorization:\s*)?(?:bearer\s+)?/i.exec(text)?.[0].length ?? 0;
  const marks: EditorMark[] = [];
  let from = start;
  for (const [index, part] of text.slice(start).split(".").entries()) {
    const className = COLORS[index];
    if (!className) break;
    const to = from + part.length;
    if (to > from) marks.push({ from, to, className });
    from = to + 1;
  }
  return marks;
}
