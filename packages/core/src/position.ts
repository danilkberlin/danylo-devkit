/** 1-based line and column. Columns count UTF-16 code units. */
export interface Position {
  line: number;
  column: number;
}

// The same line breaks the editor recognizes.
const LINE_BREAK = /\r\n|\r|\n/g;

/** Line and column of a string index. Indexes outside the text are clamped. */
export function positionAt(text: string, offset: number): Position {
  const end = Math.min(Math.max(offset, 0), text.length);
  let line = 1;
  let lineStart = 0;
  for (const match of text.matchAll(LINE_BREAK)) {
    const next = match.index + match[0].length;
    if (next > end) break;
    line++;
    lineStart = next;
  }
  return { line, column: end - lineStart + 1 };
}

/** String index of a line and column. Positions outside the text are clamped. */
export function offsetAt(text: string, { line, column }: Position): number {
  let current = 1;
  let lineStart = 0;
  let lineEnd = text.length;
  for (const match of text.matchAll(LINE_BREAK)) {
    if (current >= line) {
      lineEnd = match.index;
      break;
    }
    current++;
    lineStart = match.index + match[0].length;
  }
  return Math.min(lineStart + Math.max(column - 1, 0), lineEnd);
}
