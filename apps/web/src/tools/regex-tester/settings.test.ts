import { describe, expect, it } from "vitest";

import { toggleFlag } from "./settings";

describe("toggleFlag", () => {
  it("keeps the flags in their usual order", () => {
    expect(toggleFlag("im", "g")).toBe("gim");
    expect(toggleFlag("gim", "i")).toBe("gm");
  });

  it("never turns on both “u” and “v”", () => {
    expect(toggleFlag("gu", "v")).toBe("gv");
    expect(toggleFlag("gv", "u")).toBe("gu");
  });
});
