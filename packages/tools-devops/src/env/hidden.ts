import { parseEnv } from "./parse";

/** A part of a text, as string indexes. */
export interface EnvRange {
  from: number;
  to: number;
}

const COMMENT = /^\s*#/;

/** A variable that is commented out, up to its value. */
const COMMENTED_OUT = /^[\s#]*(?:export\s+)?[\w.-]+\s*=/;

/** A name without a value, as it is while someone types. Longer ones are rather a key or a token. */
const LONE_NAME = /^\s*(?:export\s+)?[A-Za-z_][\w.-]{0,39}\s*$/;

/** Where the part of a line starts that can contain a value, when no variable is set there. */
function hiddenFrom(line: string): number {
  if (COMMENT.test(line)) return COMMENTED_OUT.exec(line)?.[0].length ?? line.length;
  return LONE_NAME.test(line) ? line.length : 0;
}

/**
 * Everything in a `.env` file that can be a value, each part within one line. Lines that dotenv
 * ignores and variables that are commented out belong to it. Line breaks have to be `\n`.
 */
export function findHiddenParts(text: string): EnvRange[] {
  const parts: EnvRange[] = [];
  const add = (from: number, to: number) => {
    // Spaces around a value can stay as they are.
    const part = text.slice(from, to);
    const start = from + part.length - part.trimStart().length;
    const end = from + part.trimEnd().length;
    if (start < end) parts.push({ from: start, to: end });
  };

  const result = parseEnv(text);
  // Without entries, for example in a file that is too large, all lines with text are hidden.
  const values = result.ok ? result.value.entries : [];
  let next = 0;
  let from = 0;
  for (const line of text.split("\n")) {
    const to = from + line.length;
    let found = false;
    for (
      let value = values[next];
      value && value.start <= to && value.end >= from;
      value = values[next]
    ) {
      found = true;
      add(Math.max(value.start, from), Math.min(value.end, to));
      // The value goes on in the next line.
      if (value.end > to) break;
      next++;
    }
    if (!found) add(result.ok ? from + hiddenFrom(line) : from, to);
    from = to + 1;
  }
  return parts;
}
