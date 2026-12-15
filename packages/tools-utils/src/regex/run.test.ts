import fc from "fast-check";
import { describe, expect, it } from "vitest";

import type { Result } from "@devkit/core";

import { matchRegex, type RegexRequest, replaceRegex, splitRegex } from "./run";
import type { Span } from "./scan";

function valueOf<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const slice = (text: string, span: Span | null | undefined) =>
  span ? text.slice(span.start, span.end) : null;

/** The texts of all matches. */
const texts = (pattern: string, flags: string, text: string) =>
  valueOf(matchRegex({ pattern, flags, text })).matches.map((match) => slice(text, match));

describe("matchRegex", () => {
  it("finds the first match, or all with the flag g", () => {
    expect(texts("\\d", "", "a1b2")).toEqual(["1"]);
    expect(texts("\\d", "g", "a1b2")).toEqual(["1", "2"]);
    expect(texts("x", "g", "a1b2")).toEqual([]);
    expect(texts("x", "", "a1b2")).toEqual([]);
  });

  it.each([
    ["i", "B", ["b"]],
    ["m", "^b", ["b"]],
    ["s", "a.b", ["a\nb"]],
    ["u", "\\u{61}", ["a"]],
    ["v", "[\\w--a]", ["b"]],
    ["y", "b", []],
    ["y", "a", ["a"]],
    ["d", "a", ["a"]],
  ])("applies the flag %s to %s", (flag, pattern, expected) => {
    expect(texts(pattern, flag, "a\nb")).toEqual(expected);
  });

  it("stops at the first gap with the flags g and y", () => {
    expect(texts("a", "gy", "aaba")).toEqual(["a", "a"]);
  });

  it("gives the positions and names of groups", () => {
    const request = { pattern: "(?<year>\\d{4})-(\\d\\d)(T)?", flags: "", text: "on 2026-12" };
    expect(matchRegex(request)).toEqual({
      ok: true,
      value: {
        groups: ["year", null, null],
        matches: [
          { start: 3, end: 10, groups: [{ start: 3, end: 7 }, { start: 8, end: 10 }, null] },
        ],
        total: 1,
      },
      warnings: [],
    });
  });

  it("finds groups in lookarounds, outside of the match", () => {
    const { matches } = valueOf(
      matchRegex({ pattern: "(?<=(a))b(?=(c))", flags: "", text: "abc" }),
    );
    expect(matches).toEqual([
      {
        start: 1,
        end: 2,
        groups: [
          { start: 0, end: 1 },
          { start: 2, end: 3 },
        ],
      },
    ]);
  });

  it("finds empty matches, without stopping at them", () => {
    const { matches } = valueOf(matchRegex({ pattern: "b*", flags: "g", text: "abb" }));
    expect(matches.map(({ start, end }) => [start, end])).toEqual([
      [0, 0],
      [1, 3],
      [3, 3],
    ]);
  });

  it("returns at most the limit, but counts all", () => {
    const found = valueOf(matchRegex({ pattern: "a", flags: "g", text: "a".repeat(50), limit: 3 }));
    expect(found.matches).toHaveLength(3);
    expect(found.total).toBe(50);
  });

  it("returns the error of an invalid pattern", () => {
    expect(matchRegex({ pattern: "(", flags: "", text: "" })).toMatchObject({
      error: { code: "invalid-pattern" },
    });
  });

  it("returns an error when the engine gives up", () => {
    expect(matchRegex({ pattern: "(?:a|b)*c", flags: "", text: "ab".repeat(2e7) })).toMatchObject({
      error: { code: "engine-limit" },
    });
  });
});

describe("matchRegex with Unicode", () => {
  const text = "я👋🏽 👨‍👩‍👧é 名";

  it("gives positions in UTF-16 code units, like the editor", () => {
    const { matches } = valueOf(matchRegex({ pattern: "(👋.) ", flags: "u", text }));
    expect(matches).toEqual([{ start: 1, end: 6, groups: [{ start: 1, end: 5 }] }]);
    expect(texts("名", "", text)).toEqual(["名"]);
  });

  it.each(["u", "v"])("sees whole characters with the flag %s", (flag) => {
    const result = matchRegex({ pattern: ".", flags: `g${flag}`, text });
    expect(result).toMatchObject({ ok: true, warnings: [] });
    expect(texts(".", `g${flag}`, text)).toEqual([...text]);
  });

  it("finds emoji of several characters with the flag v", () => {
    expect(texts("\\p{RGI_Emoji}", "gv", text)).toEqual(["👋🏽", "👨‍👩‍👧"]);
  });

  it("finds empty matches only between characters", () => {
    const { matches } = valueOf(matchRegex({ pattern: "", flags: "gu", text: "👋a" }));
    expect(matches.map(({ start }) => start)).toEqual([0, 2, 3]);
  });

  it("warns about matches of half a character", () => {
    expect(matchRegex({ pattern: "^.", flags: "", text: "👋" })).toMatchObject({
      value: { matches: [{ start: 0, end: 1 }] },
      warnings: [{ code: "half-character", severity: "warning", line: 1, column: 1 }],
    });
    expect(matchRegex({ pattern: "a.", flags: "", text: "\na👋" })).toMatchObject({
      warnings: [{ line: 2, column: 2 }],
    });
    // It starts in the middle, and ends at an edge.
    expect(matchRegex({ pattern: "\\udc4b", flags: "", text: "👋" })).toMatchObject({
      warnings: [{ column: 1 }],
    });
    expect(matchRegex({ pattern: "..", flags: "g", text: "👋👋" })).toMatchObject({ warnings: [] });
  });
});

describe("replaceRegex", () => {
  const replace = (pattern: string, flags: string, text: string, replacement: string) =>
    replaceRegex({ pattern, flags, text, replacement });

  it.each([
    ["b", "", "abb", "-", "a-b"],
    ["b", "g", "abb", "-", "a--"],
    ["(a)(b)", "", "xab", "$2$1$$$&", "xba$ab"],
    ["(?<first>a)b", "g", "abab", "<$<first>>", "<a><a>"],
    ["b", "", "abc", "[$`$']", "a[ac]c"],
    ["a", "y", "ba", "-", "ba"],
    ["x", "g", "ab", "-", "ab"],
  ])("replaces %s with the flags %j in %s by %s", (pattern, flags, text, replacement, output) => {
    expect(replace(pattern, flags, text, replacement)).toMatchObject({
      ok: true,
      value: { output },
      warnings: [],
    });
  });

  it("also returns the matches", () => {
    expect(replace("b", "g", "abb", "")).toMatchObject({
      value: { total: 2, matches: [{ start: 1 }, { start: 2 }] },
    });
  });

  it.each([
    ["(a)", "x$2", "The pattern has no group 2, so “$2” stays as it is.", 2],
    ["(a)", "$0", "The pattern has no group 0, so “$0” stays as it is.", 1],
    ["(?<n>a)", "$<m>", "The pattern has no group “m”, so “$<m>” inserts nothing.", 1],
    ["(a)", "$<m>", "The pattern has no group “m”, so “$<m>” stays as it is.", 1],
  ])("warns when %s is replaced by %s", (pattern, replacement, message, column) => {
    const result = replace(pattern, "", "a", replacement);
    expect(result).toMatchObject({ warnings: [{ code: "unknown-group", message, column }] });
    // That is what JavaScript does.
    const isEmpty = message.endsWith("nothing.");
    expect(valueOf(result).output).toBe(isEmpty ? "" : replacement);
  });

  it("knows that $12 can be group 1 and a 2", () => {
    expect(replace("(a)", "", "a", "$12 $01 $$5")).toMatchObject({
      value: { output: "a2 a $5" },
      warnings: [],
    });
  });

  it("rejects a result that is too long for the page", () => {
    const text = "a".repeat(20_000);
    expect(replace("a", "g", text, "$'")).toMatchObject({ error: { code: "result-too-long" } });
    expect(replace("a", "g", text, "a".repeat(100_000))).toMatchObject({
      error: { code: "result-too-long" },
    });
  });

  it("returns the error of an invalid pattern", () => {
    expect(replace("[", "", "", "")).toMatchObject({ ok: false });
  });
});

describe("splitRegex", () => {
  const split = (pattern: string, flags: string, text: string, limit?: number) =>
    valueOf(splitRegex({ pattern, flags, text, limit }));

  it("returns the parts, and the matches between them", () => {
    expect(split(", ?", "", "a,b, c")).toEqual({
      groups: [],
      matches: [
        { start: 1, end: 2, groups: [] },
        { start: 3, end: 5, groups: [] },
      ],
      total: 2,
      parts: [
        { text: "a", group: null },
        { text: "b", group: null },
        { text: "c", group: null },
      ],
      totalParts: 3,
    });
  });

  it("has the groups as parts, like JavaScript", () => {
    expect(split("(,)|(;)", "g", "a,b").parts).toEqual([
      { text: "a", group: null },
      { text: ",", group: 1 },
      { text: null, group: 2 },
      { text: "b", group: null },
    ]);
  });

  it("returns at most the limit, but counts all", () => {
    expect(split("", "", "abcdef", 2)).toMatchObject({
      parts: [{ text: "a" }, { text: "b" }],
      matches: [{ start: 1 }, { start: 2 }],
      total: 5,
      totalParts: 6,
    });
  });

  it("does the same as JavaScript, with a match for every gap", () => {
    const patterns = ["a", "a*", "(a)|b*?", "", "(?=a)", "^", "$", "a|$", "(?<=b)", ".", "(👋)?"];
    const flags = ["", "g", "y", "gy", "u", "giu", "m"];
    const text = fc.string({ unit: fc.constantFrom("a", "b", "\n", "👋"), maxLength: 12 });
    fc.assert(
      fc.property(fc.constantFrom(...patterns), fc.constantFrom(...flags), text, (p, f, t) => {
        const { parts, matches, groups } = split(p, f, t);
        const expected = t.split(new RegExp(p, f)) as (string | undefined)[];
        expect(parts.map((part) => part.text)).toEqual(expected.map((part) => part ?? null));

        const between = parts.filter(({ group }) => group === null);
        if (t === "") return;
        expect(parts).toHaveLength(matches.length * (groups.length + 1) + 1);
        // Parts and matches together are the text again.
        const joined = between.map((part, i) => `${part.text}${slice(t, matches[i]) ?? ""}`);
        expect(joined.join("")).toBe(t);
      }),
      { numRuns: 2000 },
    );
  });
});

describe("all modes", () => {
  it("find what JavaScript finds", () => {
    const patterns = ["a+", "(a)(b)?", "(?<x>a|👋)", "", "\\b", ".", "[^a]", "(?!a)"];
    const flags = ["g", "", "gu", "gv", "y", "gy", "gs"];
    const text = fc.string({ unit: fc.constantFrom("a", "b", "\n", "👋", "é"), maxLength: 12 });
    fc.assert(
      fc.property(fc.constantFrom(...patterns), fc.constantFrom(...flags), text, (p, f, t) => {
        const request: RegexRequest = { pattern: p, flags: f, text: t };
        const { matches } = valueOf(matchRegex(request));
        const expected = f.includes("g")
          ? [...t.matchAll(new RegExp(p, f))]
          : [new RegExp(p, f).exec(t)].filter((match) => match !== null);
        expect(
          matches.map((match) => [
            match.start,
            slice(t, match),
            ...match.groups.map((g) => slice(t, g)),
          ]),
        ).toEqual(expected.map((match) => [match.index, ...[...match].map((g) => g ?? null)]));
        expect(valueOf(replaceRegex({ ...request, replacement: "[$&]" })).output).toBe(
          t.replace(new RegExp(p, f), "[$&]"),
        );
      }),
      { numRuns: 2000 },
    );
  });
});
