/**
 * The logo mark on a 32 × 32 grid, as one path: the letter D with a prompt sign, cut out
 * of a rounded square. Needs `fill-rule="evenodd"`. The files in `public/brand/` and
 * `src/app/icon.svg` contain the same path; `brand.test.ts` compares them.
 */
export const LOGO_MARK =
  "M8 0h16a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8ZM8.5 6v20H15a10 10 0 0 0 0-20ZM13.56 10.44 19.12 16l-5.56 5.56-2.12-2.12L14.88 16l-3.44-3.44Z";

/** The colors of the logo, for images that can't use the design tokens. */
export const BRAND_COLORS = { dark: "#0a0a0a", light: "#fafafa" } as const;
