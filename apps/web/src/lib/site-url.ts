import { currentLocale, localePath } from "@/i18n/config";

/** Stands in for the address in builds that aren't published, e.g. on a laptop or in CI. */
const PLACEHOLDER = "http://localhost:3000";

/** Validates `NEXT_PUBLIC_SITE_URL`: an origin such as `https://example.com`. */
export function resolveSiteUrl(value: string | undefined): string {
  if (!value) return PLACEHOLDER;
  const url = URL.parse(value);
  if (!url || !/^https?:$/.test(url.protocol) || url.href !== `${url.origin}/`) {
    throw new Error(`NEXT_PUBLIC_SITE_URL must be an address without a path, not "${value}".`);
  }
  return url.origin;
}

/** The address of the site, without a slash at the end. */
export const siteUrl = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

/** Search engines may only index the build that knows its public address. */
export const isPublicBuild = siteUrl !== PLACEHOLDER;

/** Full URL of a path such as `/tools`, in the language of this build. */
export function absoluteUrl(path: string): string {
  return new URL(`${localePath(currentLocale)}${path}`, siteUrl).href;
}
