import { describe, expect, it } from "vitest";

import { compileRegex, REGEX_FLAGS } from "./compile";

const errorOf = (pattern: string, flags = "") => {
  const result = compileRegex(pattern, flags);
  return result.ok ? null : result.error;
};

describe("compileRegex", () => {
  it.each(REGEX_FLAGS)("knows the flag %s", (flag) => {
    expect(compileRegex("a", flag)).toMatchObject({ ok: true, value: { flags: flag } });
  });

  it("accepts flags in any order", () => {
    expect(compileRegex("a", "yvsmigd")).toMatchObject({ value: { flags: "dgimsvy" } });
  });

  it.each([
    ["x", "unknown-flag", "JavaScript has no flag “x”."],
    ["G", "unknown-flag", "JavaScript has no flag “G”."],
    ["gig", "repeated-flag", "The flag “g” is there twice."],
    ["uv", "conflicting-flags", "The flags “u” and “v” can't be used together."],
  ])("rejects the flags %s", (flags, code, message) => {
    expect(errorOf("a", flags)).toMatchObject({ code, message });
  });

  it.each([
    ["a(b", "The “(” has no closing “)”.", 2],
    ["(a)(?:b(c)", "The “(” has no closing “)”.", 4],
    ["a)b", "The “)” has no opening “(”.", 2],
    ["a[bc", "The “[” has no closing “]”.", 2],
    ["ab\\", "The pattern ends with a single “\\”.", 3],
    ["*a", "There is nothing that “*” can repeat.", 1],
    ["a|+", "There is nothing that “+” can repeat.", 3],
    ["(?:{2,})", "There is nothing that “{2,}” can repeat.", 4],
    ["a**", "There is nothing that “*” can repeat.", 3],
  ])("says what is wrong with %s, and where", (pattern, message, column) => {
    expect(errorOf(pattern)).toMatchObject({ code: "invalid-pattern", message, line: 1, column });
  });

  it("gives the line of a mistake in a pattern with several", () => {
    expect(errorOf("a\nb(")).toMatchObject({ line: 2, column: 2 });
  });

  it("uses the words of the engine for everything else", () => {
    expect(errorOf("[b-a]/: ")?.message).toBe(
      "The pattern is not valid: Range out of order in character class.",
    );
    expect(errorOf("a\\-", "u")?.hint).toMatch(/^With the flags “u” and “v”/);
    expect(errorOf("(?>a)")?.message).toBe("The pattern is not valid: Invalid group.");
  });
});
