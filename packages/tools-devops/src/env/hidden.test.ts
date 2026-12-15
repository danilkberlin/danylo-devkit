import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { findHiddenParts, MAX_ENV_LENGTH, parseEnv } from "../index";

/** The text with a star in place of every hidden part. */
function mask(text: string): string {
  let shown = "";
  let index = 0;
  for (const { from, to } of findHiddenParts(text)) {
    shown += `${text.slice(index, from)}*`;
    index = to;
  }
  return shown + text.slice(index);
}

describe("findHiddenParts", () => {
  it.each([
    ["A=1\nB = two words\nexport C='x'\nD: 4", "A=*\nB = *\nexport C=*\nD: *"],
    ["A=\nB= \n\nC=1", "A=\nB= \n\nC=*"],
    ['KEY="begin\n  abc=\n\nend"\nA=1', "KEY=*\n  *\n\n*\nA=*"],
    ["A=\n'x'\nB=1", "A=\n*\nB=*"],
  ])("hides the values in %j", (text, expected) => {
    expect(mask(text)).toBe(expected);
  });

  it.each([
    [
      "# Database: main\n  # see https://example.com",
      "# Database: main\n  # see https://example.com",
    ],
    ["#A=old\n## export B = old", "#A=*\n## export B = *"],
    // The rest of a value that was not in quotes can look like a comment.
    ["A=pass#word\nB=1 # note", "A=*\nB=*"],
  ])("keeps only comments without values in %j", (text, expected) => {
    expect(mask(text)).toBe(expected);
  });

  it("hides lines that can't be read", () => {
    expect(mask("my password\nMIIE/abc+1\nA=1")).toBe("*\n*\nA=*");
    expect(mask("a".repeat(41))).toBe("*");
  });

  it("keeps a name that is being typed", () => {
    expect(mask("A=1\nDB_PASS\nexport B")).toBe("A=*\nDB_PASS\nexport B");
  });

  it("hides everything in a file that is too large", () => {
    const text = `A=1\n\n${"b".repeat(MAX_ENV_LENGTH)}`;
    expect(mask(text)).toBe("*\n\n*");
  });

  it("returns parts in order, within lines, that cover every value", () => {
    const token = fc.constantFrom(
      "A",
      "x1",
      "=",
      ":",
      "#",
      "'",
      '"',
      "`",
      "\\",
      " ",
      "\n",
      "A=",
      "export ",
    );
    const text = fc.array(token, { maxLength: 30 }).map((tokens) => tokens.join(""));
    fc.assert(
      fc.property(text, (input) => {
        const parts = findHiddenParts(input);
        for (const [index, { from, to }] of parts.entries()) {
          expect(from).toBeLessThan(to);
          expect(from).toBeGreaterThanOrEqual(parts[index - 1]?.to ?? 0);
          expect(input.slice(from, to)).not.toContain("\n");
        }
        const result = parseEnv(input);
        if (!result.ok) throw new Error(result.error.message);
        for (const { start, end } of result.value.entries) {
          for (let index = start; index < end; index++) {
            const hidden = parts.some(({ from, to }) => from <= index && index < to);
            if (/\S/.test(input[index] ?? "")) expect(hidden).toBe(true);
          }
        }
      }),
      { numRuns: 5000 },
    );
  });
});
