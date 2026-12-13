import { isTimeZone, LOCAL_TIME } from "@/lib/time-zone";
import { createToolSettings } from "@/lib/tool-settings";

/** Seconds that the clocks of the issuer and the reader may differ. */
export const CLOCK_SKEWS = [0, 30, 60, 300] as const;

export interface Settings {
  /** `local`, or an IANA name such as `Europe/Berlin`. */
  timeZone: string;
  clockSkew: (typeof CLOCK_SKEWS)[number];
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
