import type { JwtPart } from "./decode";

/**
 * Whether the token's times allow its use now. This says nothing about the signature.
 * `no-expiry`: usable now and forever. `unknown`: `exp` or `nbf` is not a number.
 */
export type ValidityState = "valid" | "expired" | "not-yet-valid" | "no-expiry" | "unknown";

export interface ValidityOptions {
  /** Milliseconds since 1970, like `Date.now()`. */
  now: number;
  /** Seconds that the clocks of the issuer and the reader may differ. */
  clockSkew?: number;
}

/** Compares `exp` and `nbf` with the clock, as RFC 7519 describes. */
export function checkValidity(
  payload: JwtPart["value"],
  { now, clockSkew = 0 }: ValidityOptions,
): ValidityState {
  const { exp, nbf } = payload;
  const seconds = now / 1000;
  // The token must not be used at the second of `exp` any more.
  if (typeof exp === "number" && seconds >= exp + clockSkew) return "expired";
  if (typeof nbf === "number" && seconds < nbf - clockSkew) return "not-yet-valid";
  if ([exp, nbf].some((time) => time !== undefined && typeof time !== "number")) return "unknown";
  return exp === undefined ? "no-expiry" : "valid";
}

/**
 * A time from a token for people, such as `13 Dec 2026, 15:04:05 CET`.
 * Returns `null` when it is out of range for a date. Throws on an unknown time zone.
 */
export function formatTime(seconds: number, timeZone: string, locale = "en-GB"): string | null {
  const date = new Date(seconds * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "long",
    timeZone,
  }).format(date);
}
