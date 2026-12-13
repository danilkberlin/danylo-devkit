import { describe, expect, it } from "vitest";

import { normalNumber } from "./document";

describe("normalNumber", () => {
  it.each([
    ["1", "1.0"],
    ["100", "1e2"],
    ["100", "1E+2"],
    ["0.5", "5e-1"],
    ["-12.50", "-125e-1"],
    ["0", "-0.00e7"],
    ["1200e-2", "12"],
  ])("%s equals %s", (a, b) => {
    expect(normalNumber(a)).toBe(normalNumber(b));
  });

  it.each([
    ["1", "-1"],
    ["1", "10"],
    ["0.1", "0.01"],
    ["9007199254740992", "9007199254740993"],
    ["1e400", "1e401"],
    ["1e9007199254740992", "1e9007199254740993"],
  ])("%s is not %s", (a, b) => {
    expect(normalNumber(a)).not.toBe(normalNumber(b));
  });
});
