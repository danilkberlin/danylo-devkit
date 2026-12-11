/**
 * Languages of the site. To add one: add it here and create `messages/<locale>.json`
 * with the same keys as `en.json`.
 *
 * Each locale is its own static build (see `scripts/build.ts`), chosen with
 * `NEXT_PUBLIC_LOCALE`: the default locale at `/`, the others at `/<locale>`. A static
 * export has no server that could hide the prefix of the default locale.
 */
export const locales = ["en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

/** Validates `NEXT_PUBLIC_LOCALE`; unset means the default. */
export function resolveLocale(value: string | undefined): Locale {
  if (!value) return defaultLocale;
  const locale = locales.find((known) => known === value);
  if (!locale) throw new Error(`Unknown locale "${value}". Known: ${locales.join(", ")}`);
  return locale;
}

/** URL prefix of a locale: empty for the default. */
export function localePath(locale: string): string {
  return locale === defaultLocale ? "" : `/${locale}`;
}

/** The locale of this build. */
export const currentLocale = resolveLocale(process.env.NEXT_PUBLIC_LOCALE);
