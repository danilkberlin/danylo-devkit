import { describe, expect, it } from "vitest";

import { scanPattern } from "./scan";

describe("scanPattern", () => {
  it.each<[pattern: string, flags: string, groups: (string | null)[]]>([
    ["(a)(?<year>b)((c))", "", [null, "year", null, null]],
    ["(?:a)(?=b)(?!c)(?<=d)(?<!e)(f)", "", [null]],
    ["\\((a)[(](?<b>[)\\](])", "", [null, "b"]],
    ["[[(]](a)", "", [null]],
    ["[[\\(]--[\\(]](a)", "v", [null]],
    ["(?<\\u0061>a)(?<\\u{62}>b)", "u", ["a", "b"]],
    ["(?i:a)(?i-s:(b))", "", [null]],
    ["(?<a>b)|(?<a>c)", "", ["a", "a"]],
    ["(?<$größe>a)", "", ["$größe"]],
  ])("finds the groups of %s", (pattern, flags, groups) => {
    const regex = new RegExp(`${pattern}|`, flags);
    expect(scanPattern(pattern, flags)).toEqual({ groups, problem: null, nested: null });
    // The engine counts the same.
    expect(regex.exec("")).toHaveLength(groups.length + 1);
    const names = new Set(groups.filter((name) => name !== null));
    expect(Object.keys(regex.exec("")?.groups ?? {})).toEqual([...names]);
  });

  it.each([
    ["(a+)+$", "(a+)+"],
    ["x(?:a*)*", "(?:a*)*"],
    ["(a|b?){2,}?c", "(a|b?){2,}?"],
    ["((a{1,3})b)+", "((a{1,3})b)+"],
    ["(\\d+(?:,\\d+)*)+", "(\\d+(?:,\\d+)*)+"],
    ["(a?){30}", "(a?){30}"],
    ["(a+)+(b+)+", "(a+)+"],
  ])("finds what repeats a repetition in %s", (pattern, expected) => {
    const { nested } = scanPattern(pattern, "");
    expect(nested && pattern.slice(nested.start, nested.end)).toBe(expected);
  });

  it.each(["(a+)", "(a+)?", "(ab)+", "(a{3})+", "(a{3,3})+", "a+b+", "(a+){1}", "(\\++[+*])b"])(
    "finds no repetition of a repetition in %s",
    (pattern) => {
      expect(scanPattern(pattern, "").nested).toBeNull();
    },
  );
});
