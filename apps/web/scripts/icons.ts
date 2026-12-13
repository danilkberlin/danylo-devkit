/**
 * Draws the icons that can't be SVG files from the logo mark. Run `pnpm icons` after
 * changing the logo, and commit the results. Needs Chromium: `pnpm e2e:install`.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { chromium } from "@playwright/test";

import { BRAND_COLORS, LOGO_MARK } from "../src/lib/brand.ts";

const root = join(import.meta.dirname, "..");
const browser = await chromium.launch();
const page = await browser.newPage();

/**
 * A PNG of the mark on a light tile. `padding` is a share of the size; without a background,
 * the corners stay transparent.
 */
async function draw(size: number, { padding = 0, background = "transparent" } = {}) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:${background}}svg{display:block;box-sizing:border-box;padding:${size * padding}px}</style>
     <svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="${BRAND_COLORS.dark}">
       <rect width="32" height="32" rx="8" fill="${BRAND_COLORS.light}" />
       <path fill-rule="evenodd" d="${LOGO_MARK}" />
     </svg>`,
  );
  return page.screenshot({ omitBackground: true });
}

/** An ICO file with PNG images, which all current browsers read. */
function toIco(images: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

const favicon = [];
for (const size of [16, 32, 48]) favicon.push({ size, png: await draw(size) });
writeFileSync(join(root, "src/app/favicon.ico"), toIco(favicon));

// Systems cut these two into their own shape, so the mark keeps away from the edges.
const full = { padding: 0.2, background: BRAND_COLORS.light };
writeFileSync(join(root, "src/app/apple-icon.png"), await draw(180, full));
writeFileSync(join(root, "public/icons/icon-maskable-512.png"), await draw(512, full));

for (const size of [192, 512]) {
  writeFileSync(join(root, `public/icons/icon-${size}.png`), await draw(size));
}

await browser.close();
