/**
 * Draws the icons that can't be SVG files from the logo mark, and the picture that links to
 * the repository show. Run `pnpm icons` after changing the logo, and commit the results. Needs Chromium: `pnpm e2e:install`.
 */
import { readFileSync, writeFileSync } from "node:fs";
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

/** A font as CSS that needs no file next to the page. */
function fontFace(name: string, weight: number): string {
  const file = join(root, `node_modules/geist/dist/fonts/geist-sans/${name}.woff2`);
  const data = readFileSync(file).toString("base64");
  return `@font-face{font-family:Geist;font-weight:${weight};src:url(data:font/woff2;base64,${data})}`;
}

// The size that GitHub recommends. Somebody has to upload it in the settings, see docs/launch.md.
await page.setViewportSize({ width: 1280, height: 640 });
await page.setContent(
  `<style>
     ${fontFace("Geist-Regular", 400)}
     ${fontFace("Geist-SemiBold", 600)}
     body{margin:0;box-sizing:border-box;height:640px;padding:80px;display:flex;flex-direction:column;justify-content:space-between;background:${BRAND_COLORS.dark};color:${BRAND_COLORS.light};font-family:Geist}
     header{display:flex;align-items:center;gap:24px;font-size:40px;font-weight:600}
     h1{margin:0 0 24px;font-size:84px;font-weight:600;line-height:1.1;letter-spacing:-.03em}
     p{margin:0;font-size:36px;color:#d4d4d4}
   </style>
   <header>
     <svg width="64" height="64" viewBox="0 0 32 32" fill="${BRAND_COLORS.light}">
       <path fill-rule="evenodd" d="${LOGO_MARK}" />
     </svg>
     Danylo DevKit
   </header>
   <main>
     <h1>Developer tools that<br />run in your browser</h1>
     <p>JSON, JWT, SQL, cron, .env. What you paste stays with you.</p>
   </main>`,
);
await page.evaluate(() => document.fonts.ready.then(() => undefined));
await page.screenshot({ path: join(root, "../../docs/social-preview.png") });

await browser.close();
