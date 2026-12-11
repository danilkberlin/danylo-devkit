// @vitest-environment node
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { AA_TEXT_CONTRAST, composite, contrastRatio, parseOklch } from "./contrast";

const css = readFileSync(new URL("tokens.css", import.meta.url), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`No ${selector} block in tokens.css`);
  return css.slice(start, css.indexOf("}", start));
}

function declarations(source: string): Map<string, string> {
  return new Map(
    [...source.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name = "", value = ""]) => [
      name,
      value.replace(/\s+/g, " ").trim(),
    ]),
  );
}

const light = declarations(block(":root"));
const darkOverrides = declarations(block(".dark"));
const themes = {
  light,
  dark: new Map([...light, ...darkOverrides]),
};
const tailwind = declarations(block("@theme inline"));

const STATUSES = ["destructive", "success", "warning", "info"] as const;

/** Text color → surfaces it is used on. */
const TEXT_ON_SURFACE: [text: string, surfaces: string[]][] = [
  ["foreground", ["background", "card", "popover", "muted", "secondary", "accent"]],
  ["card-foreground", ["card"]],
  ["popover-foreground", ["popover"]],
  ["primary", ["background", "card"]],
  ["primary-foreground", ["primary"]],
  ["secondary-foreground", ["secondary"]],
  ["muted-foreground", ["background", "card", "popover", "muted", "secondary", "accent"]],
  ["accent-foreground", ["accent"]],
  ["sidebar-foreground", ["sidebar", "sidebar-accent"]],
  ["sidebar-primary-foreground", ["sidebar-primary"]],
  ["sidebar-accent-foreground", ["sidebar-accent"]],
  ...["keyword", "string", "number", "property", "type"].map((name): [string, string[]] => [
    `syntax-${name}`,
    ["background", "muted"],
  ]),
  ...STATUSES.flatMap((status): [string, string[]][] => [
    [status, ["background", "card", "popover", "muted"]],
    [`${status}-foreground`, [status]],
  ]),
];

/** Strongest status tint behind status-colored text (e.g. hover:bg-destructive/20). */
const MAX_TINT = { light: 0.2, dark: 0.3 } as const;

/** WCAG 1.4.11: focus indicators and other non-text parts. */
const NON_TEXT_CONTRAST = 3;
/** Components draw the focus ring as `ring-ring/50`. */
const RING_OPACITY = 0.5;

function color(theme: Map<string, string>, name: string) {
  const value = theme.get(name);
  if (value === undefined) throw new Error(`--${name} is not defined`);
  return parseOklch(value);
}

describe("tokens.css", () => {
  it("defines every token the Tailwind theme references", () => {
    const referenced = [...tailwind.values()].flatMap((value) =>
      [...value.matchAll(/var\(--([\w-]+)\)/g)].map(([, name = ""]) => name),
    );
    const missing = referenced.filter((name) => !light.has(name));
    expect(missing).toEqual([]);
  });

  it("maps every color token into Tailwind", () => {
    const colors = [...light].filter(([, value]) => value.startsWith("oklch(")).map(([n]) => n);
    const unmapped = colors.filter((name) => tailwind.get(`color-${name}`) !== `var(--${name})`);
    expect(unmapped).toEqual([]);
  });

  it("gives every color token a dark value", () => {
    const colors = [...light].filter(([, value]) => value.startsWith("oklch(")).map(([n]) => n);
    expect(colors.filter((name) => !darkOverrides.has(name))).toEqual([]);
  });
});

describe.each(Object.entries(themes))("%s theme meets WCAG AA", (themeName, theme) => {
  const pairs = TEXT_ON_SURFACE.flatMap(([text, surfaces]) =>
    surfaces.map((surface) => [text, surface] as const),
  );

  it.each(pairs)("%s on %s", (text, surface) => {
    const ratio = contrastRatio(color(theme, text).rgb, color(theme, surface).rgb);
    expect(ratio).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
  });

  it.each(["background", "card", "popover", "muted"])("focus ring on %s", (surface) => {
    const behind = color(theme, surface).rgb;
    const ring = composite(color(theme, "ring"), behind, RING_OPACITY);
    expect(contrastRatio(ring, behind)).toBeGreaterThanOrEqual(NON_TEXT_CONTRAST);
  });

  it.each(STATUSES.flatMap((status) => ["background", "card"].map((s) => [status, s] as const)))(
    "%s on its own tint over %s",
    (status, surface) => {
      const text = color(theme, status);
      const tint = composite(
        text,
        color(theme, surface).rgb,
        MAX_TINT[themeName as keyof typeof MAX_TINT],
      );
      expect(contrastRatio(text.rgb, tint)).toBeGreaterThanOrEqual(AA_TEXT_CONTRAST);
    },
  );
});
