import { isTimeZone, LOCAL_TIME } from "@/lib/time-zone";
import { createToolSettings } from "@/lib/tool-settings";

export interface Settings {
  /** `local`, or an IANA name such as `Europe/Berlin`. */
  timeZone: string;
}

export const settingsStore = createToolSettings<Settings>(
  "timestamp-converter",
  { timeZone: LOCAL_TIME },
  { timeZone: isTimeZone },
);
