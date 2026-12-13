import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { LOGO_MARK } from "./brand";

const read = (path: string) => readFileSync(join(process.cwd(), path));

/** Width and height of a PNG, from its header. */
const pngSize = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)];

describe("brand files", () => {
  it.each(["public/brand/logo-light.svg", "public/brand/logo-dark.svg", "src/app/icon.svg"])(
    "%s shows the current logo mark",
    (path) => {
      expect(read(path).toString()).toContain(`d="${LOGO_MARK}"`);
    },
  );

  it.each([
    ["src/app/apple-icon.png", 180],
    ["public/icons/icon-192.png", 192],
    ["public/icons/icon-512.png", 512],
    ["public/icons/icon-maskable-512.png", 512],
  ])("%s is %i pixels wide and high", (path, size) => {
    expect(pngSize(read(path))).toEqual([size, size]);
  });

  it("has a favicon in three sizes", () => {
    const ico = read("src/app/favicon.ico");
    const count = ico.readUInt16LE(4);
    const sizes = Array.from({ length: count }, (_, i) =>
      pngSize(ico.subarray(ico.readUInt32LE(6 + 16 * i + 12))),
    );
    expect(sizes).toEqual([
      [16, 16],
      [32, 32],
      [48, 48],
    ]);
  });
});
