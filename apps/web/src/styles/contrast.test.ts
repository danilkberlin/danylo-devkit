import { describe, expect, it } from "vitest";

import { composite, contrastRatio, parseOklch, relativeLuminance, type Rgb } from "./contrast";

const WHITE: Rgb = [1, 1, 1];
const BLACK: Rgb = [0, 0, 0];

describe("parseOklch", () => {
  it("converts to sRGB", () => {
    expect(parseOklch("oklch(1 0 0)").rgb.map((v) => v.toFixed(3))).toEqual([
      "1.000",
      "1.000",
      "1.000",
    ]);
    expect(parseOklch("oklch(0 0 0)").rgb).toEqual(BLACK);
    // sRGB red in OKLCH.
    const red = parseOklch("oklch(0.627955 0.257683 29.2339)").rgb;
    expect(red.map((v) => v.toFixed(3))).toEqual(["1.000", "0.000", "0.000"]);
  });

  it("accepts percentages and alpha", () => {
    expect(parseOklch("oklch(100% 0 0)").rgb[0]).toBeCloseTo(1, 3);
    expect(parseOklch("oklch(1 0 0 / 10%)").alpha).toBe(0.1);
    expect(parseOklch("oklch(1 0 0 / 0.5)").alpha).toBe(0.5);
    expect(parseOklch("oklch(1 0 0)").alpha).toBe(1);
  });

  it("rejects other color formats", () => {
    expect(() => parseOklch("#ffffff")).toThrow("Unsupported color: #ffffff");
    expect(() => parseOklch("var(--background)")).toThrow();
  });
});

describe("contrastRatio", () => {
  it("matches WCAG reference values", () => {
    expect(contrastRatio(BLACK, WHITE)).toBe(21);
    expect(contrastRatio(WHITE, WHITE)).toBe(1);
    // #777777 on white is the classic "just below AA" grey: 4.48.
    const grey: Rgb = [0x77 / 255, 0x77 / 255, 0x77 / 255];
    expect(contrastRatio(grey, WHITE)).toBeCloseTo(4.48, 2);
    expect(relativeLuminance(WHITE)).toBe(1);
  });
});

describe("composite", () => {
  it("blends a translucent color over an opaque one", () => {
    expect(composite({ rgb: WHITE, alpha: 0.5 }, BLACK)).toEqual([0.5, 0.5, 0.5]);
    expect(composite({ rgb: WHITE, alpha: 1 }, BLACK, 0.25)).toEqual([0.25, 0.25, 0.25]);
  });
});
