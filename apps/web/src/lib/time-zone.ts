/** The time zone of the device, whatever it is. */
export const LOCAL_TIME = "local";

/** Checks a saved setting: `local`, or an IANA name such as `Europe/Berlin`. */
export function isTimeZone(value: unknown): boolean {
  if (typeof value !== "string") return false;
  if (value === LOCAL_TIME) return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** The IANA name of a saved time zone. */
export function resolveTimeZone(timeZone: string): string {
  return timeZone === LOCAL_TIME ? new Intl.DateTimeFormat().resolvedOptions().timeZone : timeZone;
}
