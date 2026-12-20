/**
 * WCAG 2.x contrast for the OKLCH colors used in `tokens.css`.
 * Used by `tokens.test.ts` to keep every text/surface pair at AA.
 */

/** Gamma-encoded sRGB channels in 0..1 (what browsers composite in). */
export type Rgb = readonly [number, number, number];

export interface Color {
  rgb: Rgb;
  alpha: number;
}

/** WCAG 2.2 AA for normal-size text. */
export const AA_TEXT_CONTRAST = 4.5;

// eslint-disable-next-line sonarjs/super-linear-regex -- runs on our own design tokens
const OKLCH = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)(%?))?\s*\)$/;

/** Parses `oklch(L C H)` or `oklch(L C H / A)`; L and A may be numbers or percentages. */
export function parseOklch(value: string): Color {
  const match = OKLCH.exec(value.trim());
  if (!match) throw new Error(`Unsupported color: ${value}`);
  const [, l = "", lPercent, c = "", h = "", a, aPercent] = match;

  const lightness = Number(l) / (lPercent ? 100 : 1);
  const chroma = Number(c);
  const hue = (Number(h) * Math.PI) / 180;
  const alpha = a === undefined ? 1 : Number(a) / (aPercent ? 100 : 1);

  return { rgb: oklabToSrgb(lightness, chroma * Math.cos(hue), chroma * Math.sin(hue)), alpha };
}

/** OKLab → sRGB (https://bottosson.github.io/posts/oklab/), clipped to the sRGB gamut. */
function oklabToSrgb(l: number, a: number, b: number): Rgb {
  const lms = [
    (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    (l - 0.0894841775 * a - 1.291485548 * b) ** 3,
  ] as const;

  const linear = [
    4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
    -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
    -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
  ] as const;

  return [encode(linear[0]), encode(linear[1]), encode(linear[2])];
}

function encode(linear: number): number {
  const v = Math.min(1, Math.max(0, linear));
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
}

function decode(encoded: number): number {
  return encoded <= 0.04045 ? encoded / 12.92 : ((encoded + 0.055) / 1.055) ** 2.4;
}

/** Paints `top` (with its alpha, or `alpha` if given) over an opaque `bottom`. */
export function composite(top: Color, bottom: Rgb, alpha = top.alpha): Rgb {
  const mix = (t: number, b: number) => alpha * t + (1 - alpha) * b;
  return [mix(top.rgb[0], bottom[0]), mix(top.rgb[1], bottom[1]), mix(top.rgb[2], bottom[2])];
}

export function relativeLuminance([r, g, b]: Rgb): number {
  return 0.2126 * decode(r) + 0.7152 * decode(g) + 0.0722 * decode(b);
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}
