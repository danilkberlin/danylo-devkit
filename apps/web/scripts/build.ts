/**
 * Builds the static site: one `next build` per locale, the default locale in `out/` and
 * the others in `out/<locale>/`.
 */
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { defaultLocale, type Locale, locales } from "../src/i18n/config.ts";

function build(locale: Locale): void {
  console.info(`Building locale "${locale}"`);
  const { status } = spawnSync("next", ["build"], {
    stdio: "inherit",
    env: { ...process.env, NEXT_PUBLIC_LOCALE: locale },
  });
  if (status !== 0) process.exit(status ?? 1);
}

// `next build` empties `out/`, so the others wait elsewhere until the default is built.
const others = locales.filter((locale) => locale !== defaultLocale);
const staging = mkdtempSync(join(tmpdir(), "devkit-build-"));
try {
  for (const locale of others) {
    build(locale);
    cpSync("out", join(staging, locale), { recursive: true });
  }
  build(defaultLocale);
  for (const locale of others)
    cpSync(join(staging, locale), join("out", locale), { recursive: true });
} finally {
  rmSync(staging, { recursive: true, force: true });
}
