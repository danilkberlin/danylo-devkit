import { createToolSettings } from "@/lib/tool-settings";

/** The time zone of the device, whatever it is. */
export const LOCAL_TIME = "local";

/** Seconds that the clocks of the issuer and the reader may differ. */
export const CLOCK_SKEWS = [0, 30, 60, 300] as const;

export interface Settings {
  /** `local`, or an IANA name such as `Europe/Berlin`. */
  timeZone: string;
  clockSkew: (typeof CLOCK_SKEWS)[number];
}

function isTimeZone(value: unknown): boolean {
  if (typeof value !== "string") return false;
  if (value === LOCAL_TIME) return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Tokens and keys are secrets: they must never get in here. */
export const settingsStore = createToolSettings<Settings>(
  "jwt-debugger",
  { timeZone: LOCAL_TIME, clockSkew: 0 },
  {
    timeZone: isTimeZone,
    clockSkew: (value) => CLOCK_SKEWS.some((skew) => skew === value),
  },
);

/** The IANA name of the chosen time zone. */
export function resolveTimeZone(timeZone: string): string {
  return timeZone === LOCAL_TIME ? new Intl.DateTimeFormat().resolvedOptions().timeZone : timeZone;
}
