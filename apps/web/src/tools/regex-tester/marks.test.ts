import { describe, expect, it } from "vitest";

import { markMatches } from "./marks";

describe("markMatches", () => {
  it("colors neighbouring matches differently and skips empty ones", () => {
    const match = (start: number, end: number) => ({ start, end, groups: [] });
    expect(markMatches([match(0, 2), match(2, 2), match(3, 5), match(6, 7)])).toEqual([
      { from: 0, to: 2, className: "bg-info/20" },
      { from: 3, to: 5, className: "bg-info/20" },
      { from: 6, to: 7, className: "bg-warning/25" },
    ]);
  });
});
