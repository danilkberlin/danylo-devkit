import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { explainRegex } from "./explain";

const parts = (pattern: string, flags = "") =>
  explainRegex(pattern, flags).map(({ text, kind }) => [text, kind]);

const describe1 = (pattern: string, flags = "") =>
  explainRegex(pattern, flags).map(({ description }) => description);

describe("explainRegex", () => {
  it("splits a pattern into its parts", () => {
    expect(parts("^(?<year>\\d{4})-(\\d\\d)$")).toEqual([
      ["^", "anchor"],
      ["(?<year>", "group"],
      ["\\d", "class"],
      ["{4}", "quantifier"],
      [")", "group-end"],
      ["-", "text"],
      ["(", "group"],
      ["\\d", "class"],
      ["\\d", "class"],
      [")", "group-end"],
      ["$", "anchor"],
    ]);
  });

  it("joins neighbouring characters, but not the one that a quantifier repeats", () => {
    expect(parts("color+s")).toEqual([
      ["colo", "text"],
      ["r", "text"],
      ["+", "quantifier"],
      ["s", "text"],
    ]);
    expect(describe1("Ab", "i")).toEqual(["The text “Ab”, in any case."]);
  });

  it("explains the character classes", () => {
    expect(describe1("\\d\\W\\s.")).toEqual([
      "A digit, 0–9.",
      "Any character except a word character.",
      "A whitespace character, such as a space, a tab or a line break.",
      "Any character except a line break.",
    ]);
    expect(describe1(".", "s")).toEqual(["Any character."]);
    expect(describe1("\\p{Lu}\\P{L}", "u")).toEqual([
      "A character that does have the Unicode property “Lu”.",
      "A character that does not have the Unicode property “L”.",
    ]);
  });

  it("lists what a set contains", () => {
    expect(describe1("[a-z0-9_]")).toEqual(["One character: a–z, 0–9 or “_”."]);
    expect(describe1("[^\\d\\s]")).toEqual(["Any character except a digit or whitespace."]);
    expect(describe1("[-.]")).toEqual(["One character: “-” or “.”."]);
    expect(describe1("[]")).toEqual(["Nothing: an empty set never matches."]);
    expect(describe1("[^]")).toEqual(["Any character."]);
    expect(describe1("[\\x41-\\u005A\\n\\b]")).toEqual([
      "One character: A–Z, a line break (LF) or a backspace.",
    ]);
    expect(describe1("[\\p{L}--[a-z]]", "v")).toEqual([
      "One character of this set, which combines other sets.",
    ]);
    expect(describe1("[abc")).toEqual(["A “[” without a closing “]”."]);
  });

  it("explains the quantifiers, greedy and lazy", () => {
    expect(describe1("a*b+?c?d{2}e{2,}f{2,5}?")).toEqual([
      "The text “a”.",
      "Repeats the part before it zero or more times, as many as possible.",
      "The text “b”.",
      "Repeats the part before it one or more times, as few as possible (lazy).",
      "The text “c”.",
      "Repeats the part before it zero or one time: it is optional, as many as possible.",
      "The text “d”.",
      "Repeats the part before it exactly 2 times.",
      "The text “e”.",
      "Repeats the part before it 2 or more times, as many as possible.",
      "The text “f”.",
      "Repeats the part before it between 2 and 5 times, as few as possible (lazy).",
    ]);
    expect(describe1("a{1}")[1]).toBe("Repeats the part before it exactly 1 time.");
  });

  it("explains the groups and numbers them", () => {
    expect(describe1("(a)(?:b)(?<c>c)(?i:d)(?-m:e)")).toEqual([
      "Starts group 1, which captures what it matches.",
      "The text “a”.",
      "Ends group 1.",
      "Starts a group that doesn't capture.",
      "The text “b”.",
      "Ends the group.",
      "Starts group 2 “c”, which captures what it matches.",
      "The text “c”.",
      "Ends group 2.",
      "Starts a group that turns on the flags “i” inside it.",
      "The text “d”.",
      "Ends the group.",
      "Starts a group that turns off the flags “m” inside it.",
      "The text “e”.",
      "Ends the group.",
    ]);
  });

  it("gives the depth of each part", () => {
    expect(explainRegex("(a(b))c", "").map(({ depth }) => depth)).toEqual([0, 1, 1, 2, 1, 0, 0]);
  });

  it("explains the lookarounds", () => {
    expect(describe1("(?=a)(?!b)(?<=c)(?<!d)").filter((_, i) => i % 3 === 0)).toEqual([
      "Checks that the position is followed by what is in the group, without matching it (lookahead).",
      "Checks that the position is not followed by what is in the group, without matching it (lookahead).",
      "Checks that the position is preceded by what is in the group, without matching it (lookbehind).",
      "Checks that the position is not preceded by what is in the group, without matching it (lookbehind).",
    ]);
  });

  it("explains the anchors with and without the flag m", () => {
    expect(describe1("^$\\b\\B")).toEqual([
      "The start of the text.",
      "The end of the text.",
      "A word boundary: between a word character and another character.",
      "A position that is not a word boundary.",
    ]);
    expect(describe1("^$", "m")).toEqual(["The start of a line.", "The end of a line."]);
  });

  it("explains alternatives and backreferences", () => {
    expect(describe1("(a)|\\1\\k<x>\\2", "")).toEqual([
      "Starts group 1, which captures what it matches.",
      "The text “a”.",
      "Ends group 1.",
      "Or: the part before it, or the part after it.",
      "The same text that group 1 matched.",
      "The same text that group “x” matched.",
      "The same text that group 2 matched, if the pattern has that group; otherwise an octal escape.",
    ]);
  });

  it("explains escapes", () => {
    expect(describe1("\\.\\t\\x41\\u00e9\\u{1F600}\\cJ", "u")).toEqual([
      "The character “.” itself.",
      "A tab.",
      "The character U+0041 “A”.",
      "The character U+00E9 “é”.",
      "The character U+1F600 “😀”.",
      "The control character Ctrl+J.",
    ]);
    expect(describe1("\\u0000")).toEqual(["The character U+0000."]);
  });

  it("keeps an emoji whole with the flag u", () => {
    expect(parts("😀+", "u")).toEqual([
      ["😀", "text"],
      ["+", "quantifier"],
    ]);
  });

  it("marks what it doesn't understand", () => {
    expect(parts("a)(?>b")).toEqual([
      ["a", "text"],
      [")", "unknown"],
      ["(?", "unknown"],
      [">b", "text"],
    ]);
    expect(describe1("\\")).toEqual(["A “\\” with nothing after it."]);
  });

  it("covers every character of any pattern, in order", () => {
    fc.assert(
      fc.property(
        fc.string({ unit: fc.constantFrom(..."ab\\[]()?*+{},-^$|.:<>=!dk1") }),
        (pattern) => {
          const tokens = explainRegex(pattern, "");
          expect(tokens.map(({ text }) => text).join("")).toBe(pattern);
          for (const { start, end, text } of tokens) {
            expect(end).toBeGreaterThan(start);
            expect(pattern.slice(start, end)).toBe(text);
          }
        },
      ),
    );
  });

  it("stays fast for many unclosed group names", () => {
    const pattern = `(?<${"(?<=".repeat(20_000)}`;
    const start = performance.now();
    expect(explainRegex(pattern, "").length).toBeGreaterThan(20_000);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
