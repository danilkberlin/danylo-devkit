import { describe, expect, it } from "vitest";

import { err, ok, problemsOf, type ToolError } from "./index";

const warning: ToolError = { code: "duplicate-key", message: "Duplicate key", severity: "warning" };

describe("results", () => {
  it("wraps a value, without warnings by default", () => {
    expect(ok(1)).toEqual({ ok: true, value: 1, warnings: [] });
    expect(ok(1, [warning]).warnings).toEqual([warning]);
  });

  it("wraps an error with error severity", () => {
    expect(err({ code: "empty", message: "Nothing to format", line: 1, column: 1 })).toEqual({
      ok: false,
      error: {
        code: "empty",
        message: "Nothing to format",
        line: 1,
        column: 1,
        severity: "error",
      },
    });
  });

  it("lists the problems of either kind", () => {
    const failed = err({ code: "empty", message: "Nothing to format" });

    expect(problemsOf(failed)).toEqual([failed.error]);
    expect(problemsOf(ok(1, [warning]))).toEqual([warning]);
    expect(problemsOf(ok(1))).toEqual([]);
  });
});
